<?php

namespace Tests\Feature;

use App\Models\Admin;
use App\Models\Organization;
use App\Models\Package;
use App\Models\Payment;
use App\Models\PaymentGateway;
use App\Models\Role;
use App\Models\Wallet;
use App\Services\WalletService;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use RuntimeException;
use Tests\TestCase;

class WalletAndWebhookTest extends TestCase
{
    use RefreshDatabase;

    private Admin $admin;

    private Organization $organization;

    private Package $package;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);

        $this->admin = Admin::create([
            'role_id' => Role::where('name', 'finance')->firstOrFail()->id,
            'name' => 'Finance Admin',
            'email' => 'finance@callforce.ai',
            'password' => 'Password123!',
            'is_active' => true,
        ]);

        $this->organization = Organization::create([
            'name' => 'Apex Health',
            'slug' => 'apex-health',
            'email' => 'billing@apex.example',
            'status' => 'active',
        ]);

        $this->package = Package::create([
            'name' => 'Growth Pack',
            'slug' => 'growth-pack',
            'price' => '199.00',
            'credits' => '225.5000',
            'is_active' => true,
        ]);

        PaymentGateway::create([
            'provider' => 'stripe',
            'is_active' => true,
            'mode' => 'test',
            'publishable_key' => 'pk_test_12345',
            'secret_key' => 'sk_test_secret_value',
            'webhook_secret' => 'whsec_test_secret_value',
        ]);
    }

    public function test_wallet_credit_and_debit_use_exact_decimal_math_and_prevent_overdraft(): void
    {
        $walletService = app(WalletService::class);

        $tx1 = $walletService->credit($this->organization, '10.1234', 'Initial deposit');
        $this->assertSame('0.0000', (string) $tx1->balance_before);
        $this->assertSame('10.1234', (string) $tx1->balance_after);

        $tx2 = $walletService->credit($this->organization, '0.8766', 'Top up');
        $this->assertSame('10.1234', (string) $tx2->balance_before);
        $this->assertSame('11.0000', (string) $tx2->balance_after);

        $tx3 = $walletService->debit($this->organization, '4.2500', 'Call usage');
        $this->assertSame('11.0000', (string) $tx3->balance_before);
        $this->assertSame('6.7500', (string) $tx3->balance_after);

        $this->expectException(RuntimeException::class);
        $walletService->debit($this->organization, '7.0000', 'Overdraft attempt');
    }

    public function test_stripe_checkout_and_idempotent_webhook_credit_wallet_once(): void
    {
        Sanctum::actingAs($this->admin);

        Http::fake([
            'https://api.stripe.com/v1/checkout/sessions' => Http::response([
                'id' => 'cs_test_abc123',
                'url' => 'https://checkout.stripe.com/c/pay/cs_test_abc123',
                'payment_intent' => 'pi_test_xyz789',
            ], 200),
        ]);

        $checkoutRes = $this->postJson('/api/v1/payments/checkout', [
            'organization_id' => $this->organization->id,
            'package_id' => $this->package->id,
        ]);

        $checkoutRes->assertCreated()
            ->assertJsonPath('data.session_id', 'cs_test_abc123')
            ->assertJsonPath('data.checkout_url', 'https://checkout.stripe.com/c/pay/cs_test_abc123');

        $eventPayload = [
            'id' => 'evt_test_unique_001',
            'type' => 'checkout.session.completed',
            'data' => [
                'object' => [
                    'id' => 'cs_test_abc123',
                    'payment_intent' => 'pi_test_xyz789',
                ],
            ],
        ];
        $rawBody = json_encode($eventPayload, JSON_THROW_ON_ERROR);
        $timestamp = time();
        $signature = 't='.$timestamp.',v1='.hash_hmac('sha256', "{$timestamp}.{$rawBody}", 'whsec_test_secret_value');

        // Invalid signature must be rejected
        $this->call('POST', '/api/v1/webhooks/stripe', [], [], [], [
            'HTTP_STRIPE_SIGNATURE' => 't='.$timestamp.',v1=invalid_sig',
            'CONTENT_TYPE' => 'application/json',
        ], $rawBody)->assertStatus(400);

        // First valid webhook credits the wallet
        $first = $this->call('POST', '/api/v1/webhooks/stripe', [], [], [], [
            'HTTP_STRIPE_SIGNATURE' => $signature,
            'CONTENT_TYPE' => 'application/json',
        ], $rawBody);

        $first->assertOk()
            ->assertJsonPath('data.idempotent_skip', false)
            ->assertJsonPath('data.status', 'processed');

        $wallet = Wallet::where('organization_id', $this->organization->id)->firstOrFail();
        $this->assertSame('225.5000', (string) $wallet->balance);

        $payment = Payment::where('stripe_session_id', 'cs_test_abc123')->firstOrFail();
        $this->assertSame('succeeded', $payment->status);

        // Duplicate webhook with same event ID must NOT credit wallet twice
        $duplicate = $this->call('POST', '/api/v1/webhooks/stripe', [], [], [], [
            'HTTP_STRIPE_SIGNATURE' => $signature,
            'CONTENT_TYPE' => 'application/json',
        ], $rawBody);

        $duplicate->assertOk()
            ->assertJsonPath('data.idempotent_skip', true);

        $wallet->refresh();
        $this->assertSame('225.5000', (string) $wallet->balance);
        $this->assertDatabaseCount('wallet_transactions', 1);
    }

    public function test_gateway_credentials_are_encrypted_and_never_exposed_in_api(): void
    {
        Sanctum::actingAs($this->admin);

        $updateRes = $this->putJson('/api/v1/payment-gateways/stripe', [
            'mode' => 'test',
            'is_active' => true,
            'publishable_key' => 'pk_test_new',
            'secret_key' => 'sk_test_super_secret_999',
            'webhook_secret' => 'whsec_super_secret_999',
        ]);

        $updateRes->assertOk()
            ->assertJsonPath('data.has_secret_key', true)
            ->assertJsonPath('data.has_webhook_secret', true)
            ->assertJsonMissing(['secret_key' => 'sk_test_super_secret_999'])
            ->assertJsonMissing(['webhook_secret' => 'whsec_super_secret_999']);

        $rawRow = DB::table('payment_gateways')->where('provider', 'stripe')->first();
        $this->assertNotSame('sk_test_super_secret_999', $rawRow->secret_key);
        $this->assertNotSame('whsec_super_secret_999', $rawRow->webhook_secret);

        $getRes = $this->getJson('/api/v1/payment-gateways/stripe');
        $getRes->assertOk()
            ->assertJsonMissing(['secret_key'])
            ->assertJsonMissing(['webhook_secret']);
    }
}
