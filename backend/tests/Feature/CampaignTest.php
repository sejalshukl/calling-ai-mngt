<?php

namespace Tests\Feature;

use App\Jobs\DialContactJob;
use App\Jobs\ProcessCampaignJob;
use App\Models\Admin;
use App\Models\Agent;
use App\Models\Campaign;
use App\Models\CampaignContact;
use App\Models\Organization;
use App\Models\Role;
use App\Services\FakeDialerService;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Bus;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CampaignTest extends TestCase
{
    use RefreshDatabase;

    private Admin $admin;

    private Organization $org;

    private Agent $agent1;

    private Agent $agent2;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);

        $this->admin = Admin::create([
            'role_id' => Role::where('name', 'support')->firstOrFail()->id,
            'name' => 'Support Admin',
            'email' => 'support@callforce.ai',
            'password' => 'Password123!',
            'is_active' => true,
        ]);

        $this->org = Organization::create([
            'name' => 'Nova Realty',
            'slug' => 'nova-realty',
            'status' => 'active',
            'concurrency_limit' => 2,
        ]);

        $this->agent1 = Agent::create([
            'organization_id' => $this->org->id,
            'name' => 'Outbound Bot 1',
            'phone_number' => '+14155550101',
            'call_type' => 'sip',
            'status' => 'active',
        ]);

        $this->agent2 = Agent::create([
            'organization_id' => $this->org->id,
            'name' => 'Outbound Bot 2',
            'phone_number' => '+14155550102',
            'call_type' => 'web',
            'status' => 'active',
        ]);

        Sanctum::actingAs($this->admin);
    }

    public function test_csv_import_validates_e164_deduplicates_and_blocks_active_conflicts(): void
    {
        $campaign1 = Campaign::create([
            'organization_id' => $this->org->id,
            'agent_id' => $this->agent1->id,
            'name' => 'Active Campaign',
            'outbound_number' => '+14155550101',
            'status' => 'running',
            'max_contacts' => 10,
        ]);

        CampaignContact::create([
            'campaign_id' => $campaign1->id,
            'phone_number' => '+14155551111',
            'status' => 'pending',
        ]);

        $campaign2 = Campaign::create([
            'organization_id' => $this->org->id,
            'agent_id' => $this->agent2->id,
            'name' => 'New Campaign',
            'outbound_number' => '+14155550102',
            'status' => 'draft',
            'max_contacts' => 10,
        ]);

        $csvContent = implode("\n", [
            'phone_number,name,company',
            '+14155552222,Alice,Acme',
            '+14155552222,Alice Duplicate,Acme',
            '+14155551111,Active Conflict,Beta',
            'invalid-phone,Bob,Gamma',
            '+14155553333,Charlie,Delta',
        ]);

        $file = UploadedFile::fake()->createWithContent('contacts.csv', $csvContent);

        $res = $this->postJson("/api/v1/campaigns/{$campaign2->id}/import", ['file' => $file]);

        $res->assertOk()
            ->assertJsonPath('data.report.imported', 2)
            ->assertJsonPath('data.report.skipped_duplicates', 1)
            ->assertJsonPath('data.report.skipped_active_conflict', 1)
            ->assertJsonPath('data.report.invalid_rows', 1)
            ->assertJsonPath('data.campaign.total_contacts', 2);
    }

    public function test_only_one_active_campaign_per_agent_is_allowed(): void
    {
        $c1 = Campaign::create([
            'organization_id' => $this->org->id,
            'agent_id' => $this->agent1->id,
            'name' => 'C1',
            'outbound_number' => '+14155550101',
            'status' => 'running',
            'total_contacts' => 1,
        ]);

        $c2 = Campaign::create([
            'organization_id' => $this->org->id,
            'agent_id' => $this->agent1->id,
            'name' => 'C2',
            'outbound_number' => '+14155550101',
            'status' => 'draft',
            'total_contacts' => 1,
        ]);

        CampaignContact::create([
            'campaign_id' => $c2->id,
            'phone_number' => '+14155554444',
            'status' => 'pending',
        ]);

        $this->postJson("/api/v1/campaigns/{$c2->id}/start")
            ->assertStatus(422)
            ->assertJsonPath('success', false);

        $this->assertNotSame('queued', $c2->fresh()->status);
    }

    public function test_pause_resume_stop_and_job_status_check_before_dialing(): void
    {
        Bus::fake();

        $campaign = Campaign::create([
            'organization_id' => $this->org->id,
            'agent_id' => $this->agent1->id,
            'name' => 'Lifecycle Test',
            'outbound_number' => '+14155550101',
            'status' => 'draft',
            'total_contacts' => 1,
        ]);

        $contact = CampaignContact::create([
            'campaign_id' => $campaign->id,
            'phone_number' => '+14155555555',
            'status' => 'pending',
        ]);

        $this->postJson("/api/v1/campaigns/{$campaign->id}/start")
            ->assertOk()
            ->assertJsonPath('data.status', 'queued');

        $this->postJson("/api/v1/campaigns/{$campaign->id}/pause")
            ->assertOk()
            ->assertJsonPath('data.status', 'paused');

        // DialContactJob must NOT dial if campaign is paused
        $job = new DialContactJob($campaign->id, $contact->id);
        $job->handle(app(FakeDialerService::class));
        $this->assertSame('pending', $contact->fresh()->status);
        $this->assertSame(0, $contact->fresh()->attempts);

        $this->postJson("/api/v1/campaigns/{$campaign->id}/resume")
            ->assertOk()
            ->assertJsonPath('data.status', 'running');

        $this->postJson("/api/v1/campaigns/{$campaign->id}/stop")
            ->assertOk()
            ->assertJsonPath('data.status', 'stopped');
    }

    public function test_per_organization_concurrency_limit_is_respected(): void
    {
        Bus::fake();

        $campaign = Campaign::create([
            'organization_id' => $this->org->id, // concurrency_limit = 2
            'agent_id' => $this->agent1->id,
            'name' => 'Concurrency Test',
            'outbound_number' => '+14155550101',
            'status' => 'queued',
            'total_contacts' => 4,
        ]);

        foreach (['+14155550001', '+14155550002', '+14155550003', '+14155550004'] as $num) {
            CampaignContact::create([
                'campaign_id' => $campaign->id,
                'phone_number' => $num,
                'status' => 'pending',
            ]);
        }

        (new ProcessCampaignJob($campaign->id))->handle();

        Bus::assertDispatchedTimes(DialContactJob::class, 2);
    }

    public function test_sync_queue_completes_campaign_and_records_call_transactions(): void
    {
        $campaign = Campaign::create([
            'organization_id' => $this->org->id,
            'agent_id' => $this->agent1->id,
            'name' => 'Full Run',
            'outbound_number' => '+14155550101',
            'status' => 'draft',
            'total_contacts' => 2,
        ]);

        CampaignContact::create(['campaign_id' => $campaign->id, 'phone_number' => '+14155550011', 'status' => 'pending']);
        CampaignContact::create(['campaign_id' => $campaign->id, 'phone_number' => '+14155550012', 'status' => 'pending']);

        $this->postJson("/api/v1/campaigns/{$campaign->id}/start")
            ->assertOk();

        $fresh = $campaign->fresh();
        $this->assertSame('completed', $fresh->status);
        $this->assertSame(2, $fresh->processed_contacts);
        $this->assertDatabaseCount('call_transactions', 2);
    }
}
