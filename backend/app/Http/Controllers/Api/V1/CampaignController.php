<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Campaign\ImportCampaignContactsRequest;
use App\Http\Requests\Campaign\StoreCampaignRequest;
use App\Http\Resources\CampaignContactResource;
use App\Http\Resources\CampaignResource;
use App\Http\Traits\ApiResponse;
use App\Models\Campaign;
use App\Services\CampaignService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use RuntimeException;

class CampaignController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly CampaignService $campaignService) {}

    public function index(Request $request): JsonResponse
    {
        $query = Campaign::with(['organization', 'agent']);

        if ($search = $request->string('search')->trim()->value()) {
            $query->where('name', 'like', "%{$search}%");
        }

        if ($status = $request->string('status')->trim()->value()) {
            $query->where('status', $status);
        }

        if ($orgId = $request->input('organization_id')) {
            $query->where('organization_id', $orgId);
        }

        $perPage = min(max((int) $request->input('per_page', 15), 1), 100);
        $paginator = $query->orderByDesc('id')->paginate($perPage);

        return $this->paginated($paginator, CampaignResource::collection($paginator->items()));
    }

    public function store(StoreCampaignRequest $request): JsonResponse
    {
        $data = $request->validated();
        $data['status'] = 'draft';
        $data['max_contacts'] = $data['max_contacts'] ?? 1000;

        $campaign = Campaign::create($data);
        $campaign->load(['organization', 'agent']);

        return $this->success(new CampaignResource($campaign), 'Campaign created successfully.', 201);
    }

    public function show(Campaign $campaign): JsonResponse
    {
        $campaign->load(['organization', 'agent']);

        return $this->success(new CampaignResource($campaign));
    }

    public function contacts(Request $request, Campaign $campaign): JsonResponse
    {
        $query = $campaign->contacts();

        if ($status = $request->string('status')->trim()->value()) {
            $query->where('status', $status);
        }

        $perPage = min(max((int) $request->input('per_page', 20), 1), 100);
        $paginator = $query->orderBy('id')->paginate($perPage);

        return $this->paginated($paginator, CampaignContactResource::collection($paginator->items()));
    }

    public function import(ImportCampaignContactsRequest $request, Campaign $campaign): JsonResponse
    {
        try {
            $report = $this->campaignService->importContacts($campaign, $request->file('file'));
        } catch (RuntimeException $e) {
            return $this->error($e->getMessage(), 422);
        }

        return $this->success([
            'report' => $report,
            'campaign' => new CampaignResource($campaign->fresh(['organization', 'agent'])),
        ], 'Contacts imported.');
    }

    public function start(Campaign $campaign): JsonResponse
    {
        try {
            $updated = $this->campaignService->start($campaign);
        } catch (RuntimeException $e) {
            return $this->error($e->getMessage(), 422);
        }

        return $this->success(new CampaignResource($updated->load(['organization', 'agent'])), 'Campaign started.');
    }

    public function pause(Campaign $campaign): JsonResponse
    {
        try {
            $updated = $this->campaignService->pause($campaign);
        } catch (RuntimeException $e) {
            return $this->error($e->getMessage(), 422);
        }

        return $this->success(new CampaignResource($updated->load(['organization', 'agent'])), 'Campaign paused.');
    }

    public function resume(Campaign $campaign): JsonResponse
    {
        try {
            $updated = $this->campaignService->resume($campaign);
        } catch (RuntimeException $e) {
            return $this->error($e->getMessage(), 422);
        }

        return $this->success(new CampaignResource($updated->load(['organization', 'agent'])), 'Campaign resumed.');
    }

    public function stop(Campaign $campaign): JsonResponse
    {
        try {
            $updated = $this->campaignService->stop($campaign);
        } catch (RuntimeException $e) {
            return $this->error($e->getMessage(), 422);
        }

        return $this->success(new CampaignResource($updated->load(['organization', 'agent'])), 'Campaign stopped.');
    }
}
