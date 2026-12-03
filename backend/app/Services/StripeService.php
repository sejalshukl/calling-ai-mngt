<?php

namespace App\Services;

use App\Models\Organization;
use App\Models\Package;
use App\Models\PackagePurchase;
use App\Models\Payment;
use App\Models\PaymentGateway;
use App\Models\WebhookEvent;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class StripeService
{
    public function __construct(private readonly WalletService $walletService) {}

    /**
     * Resolve active Stripe credentials from encrypted DB storage or config fallback.
     *
     * @return array{secret_key: string, webhook_secret: string, publishable_key: ?string}
     */
    public function getCredentials(): array
    {
        $gateway = PaymentGateway::where('provider', 'stripe')->first();

        $secretKey = $gateway?->secret_key ?: config('services.stripe.secret');
        $webhookSecret = $gateway?->webhook_secret ?: config('services.stripe.webhook_secret');
        $publishableKey = $gateway?->publishable_key ?: config('services.stripe.key');

        if (! $secretKey) {
            throw new RuntimeException('Stripe secret key is not configured.');
        }

        return [
            'secret_key' => (string) $secretKey,
            'webhook_secret' => (string) ($webhookSecret ?? ''),
            'publishable_key' => $publishableKey ? (string) $publishableKey : null,
        ];
    }

    /**
     * Create a Stripe Checkout Session and record pending purchase & payment rows.
     *
     * @return array{payment: Payment, checkout_url: string, session_id: string}
     */
    public function createCheckoutSession(
        Organization $organization,
        Package $package,
        string $successUrl,
        string $cancelUrl,
    ): array {
        if (! $package->is_active) {
            throw new RuntimeException('Cannot checkout an inactive package.');
        }

        $credentials = $this->getCredentials();
        $unitAmountCents = (int) bcmul((string) $package->price, '100', 0);

        $purchase = PackagePurchase::create([
            'organization_id' => $organization->id,
            'package_id' => $package->id,
            'amount' => $package->price,
            'credits' => $package->credits,
            'status' => 'pending',
        ]);

        $response = Http::withBasicAuth($credentials['secret_key'], '')
            ->asForm()
            ->post('https://api.stripe.com/v1/checkout/sessions', [
                'mode' => 'payment',
                'success_url' => $successUrl,
                'cancel_url' => $cancelUrl,
                'client_reference_id' => (string) $organization->id,
                'line_items[0][price_data][currency]' => 'usd',
                'line_items[0][price_data][product_data][name]' => $package->name,
                'line_items[0][price_data][unit_amount]' => $unitAmountCents,
                'line_items[0][quantity]' => 1,
                'metadata[organization_id]' => (string) $organization->id,
                'metadata[package_id]' => (string) $package->id,
                'metadata[package_purchase_id]' => (string) $purchase->id,
            ]);

        if ($response->failed()) {
            $purchase->update(['status' => 'failed']);
            $errorMsg = $response->json('error.message') ?? 'Stripe Checkout session creation failed.';
            throw new RuntimeException($errorMsg);
        }

        $session = $response->json();

        $payment = Payment::create([
            'organization_id' => $organization->id,
            'package_purchase_id' => $purchase->id,
            'stripe_session_id' => $session['id'],
            'stripe_payment_intent_id' => $session['payment_intent'] ?? null,
            'amount' => $package->price,
            'currency' => 'USD',
            'status' => 'pending',
        ]);

        return [
            'payment' => $payment->load(['organization', 'packagePurchase.package']),
            'checkout_url' => $session['url'],
            'session_id' => $session['id'],
        ];
    }

    /**
     * Verify Stripe-Signature header using HMAC-SHA256 and timestamp tolerance.
     */
    public function verifyWebhookSignature(string $rawPayload, ?string $signatureHeader, int $toleranceSeconds = 300): bool
    {
        if (! $signatureHeader) {
            return false;
        }

        $credentials = $this->getCredentials();
        $webhookSecret = $credentials['webhook_secret'];

        if ($webhookSecret === '') {
            return false;
        }

        $parts = [];
        foreach (explode(',', $signatureHeader) as $item) {
            $kv = explode('=', trim($item), 2);
            if (count($kv) === 2) {
                $parts[$kv[0]][] = $kv[1];
            }
        }

        $timestamp = $parts['t'][0] ?? null;
        $signatures = $parts['v1'] ?? [];

        if (! $timestamp || ! is_numeric($timestamp) || empty($signatures)) {
            return false;
        }

        if (abs(time() - (int) $timestamp) > $toleranceSeconds) {
            return false;
        }

        $expected = hash_hmac('sha256', "{$timestamp}.{$rawPayload}", $webhookSecret);

        foreach ($signatures as $sig) {
            if (hash_equals($expected, $sig)) {
                return true;
            }
        }

        return false;
    }

    /**
     * Process a verified Stripe webhook event idempotently inside a database transaction.
     *
     * @return array{idempotent_skip: bool, event: WebhookEvent}
     */
    public function handleWebhookEvent(array $payload): array
    {
        $eventId = $payload['id'] ?? null;
        $eventType = $payload['type'] ?? null;

        if (! $eventId || ! $eventType) {
            throw new RuntimeException('Invalid Stripe webhook payload.');
        }

        try {
            return DB::transaction(function () use ($eventId, $eventType, $payload) {
                $existing = WebhookEvent::where('stripe_event_id', $eventId)->lockForUpdate()->first();

                if ($existing && $existing->status === 'processed') {
                    return [
                        'idempotent_skip' => true,
                        'event' => $existing,
                    ];
                }

                $event = $existing ?? WebhookEvent::create([
                    'stripe_event_id' => $eventId,
                    'type' => $eventType,
                    'payload' => $payload,
                    'status' => 'pending',
                ]);

                if ($eventType === 'checkout.session.completed') {
                    $this->processCheckoutCompleted($payload['data']['object'] ?? []);
                } elseif ($eventType === 'checkout.session.expired') {
                    $this->processCheckoutExpired($payload['data']['object'] ?? []);
                }

                $event->update([
                    'status' => 'processed',
                    'processed_at' => now(),
                    'error_message' => null,
                ]);

                return [
                    'idempotent_skip' => false,
                    'event' => $event->fresh(),
                ];
            });
        } catch (UniqueConstraintViolationException) {
            $existing = WebhookEvent::where('stripe_event_id', $eventId)->firstOrFail();

            return [
                'idempotent_skip' => true,
                'event' => $existing,
            ];
        }
    }

    private function processCheckoutCompleted(array $session): void
    {
        $sessionId = $session['id'] ?? null;
        if (! $sessionId) {
            return;
        }

        $payment = Payment::where('stripe_session_id', $sessionId)->lockForUpdate()->first();
        if (! $payment || $payment->status === 'succeeded') {
            return;
        }

        $payment->update([
            'status' => 'succeeded',
            'stripe_payment_intent_id' => $session['payment_intent'] ?? $payment->stripe_payment_intent_id,
            'paid_at' => now(),
        ]);

        $purchase = $payment->packagePurchase()->lockForUpdate()->first();
        if ($purchase) {
            $purchase->update(['status' => 'completed']);

            $organization = Organization::findOrFail($payment->organization_id);
            $this->walletService->credit(
                organization: $organization,
                amount: (string) $purchase->credits,
                description: "Package purchase #{$purchase->id} (Stripe {$sessionId})",
                referenceType: PackagePurchase::class,
                referenceId: $purchase->id,
                type: 'credit',
            );
        }
    }

    private function processCheckoutExpired(array $session): void
    {
        $sessionId = $session['id'] ?? null;
        if (! $sessionId) {
            return;
        }

        $payment = Payment::where('stripe_session_id', $sessionId)->lockForUpdate()->first();
        if (! $payment || $payment->status !== 'pending') {
            return;
        }

        $payment->update(['status' => 'expired']);
        $payment->packagePurchase?->update(['status' => 'cancelled']);
    }
}
