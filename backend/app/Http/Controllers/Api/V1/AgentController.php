<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Agent\StoreAgentRequest;
use App\Http\Requests\Agent\UpdateAgentRequest;
use App\Http\Resources\AgentResource;
use App\Http\Traits\ApiResponse;
use App\Models\Agent;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AgentController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly AuditLogger $auditLogger) {}

    public function index(Request $request): JsonResponse
    {
        $query = Agent::with('organization');

        if ($search = $request->string('search')->trim()->value()) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('phone_number', 'like', "%{$search}%");
            });
        }

        if ($orgId = $request->input('organization_id')) {
            $query->where('organization_id', $orgId);
        }

        if ($status = $request->string('status')->trim()->value()) {
            $query->where('status', $status);
        }

        if ($direction = $request->string('direction')->trim()->value()) {
            $query->where('direction', $direction);
        }

        if ($callType = $request->string('call_type')->trim()->value()) {
            $query->where('call_type', $callType);
        }

        $perPage = min(max((int) $request->input('per_page', 15), 1), 100);
        $paginator = $query->orderByDesc('id')->paginate($perPage);

        return $this->paginated($paginator, AgentResource::collection($paginator->items()));
    }

    public function store(StoreAgentRequest $request): JsonResponse
    {
        $data = $request->validated();
        $data['voice'] = $data['voice'] ?? 'alloy';
        $data['languages'] = $data['languages'] ?? ['en-US'];
        $data['direction'] = $data['direction'] ?? 'outbound';
        $data['call_type'] = $data['call_type'] ?? 'sip';
        $data['status'] = $data['status'] ?? 'active';

        $agent = Agent::create($data);
        $this->auditLogger->log('agent.created', $agent, null, $agent->toArray());

        return $this->success(new AgentResource($agent->load('organization')), 'AI Agent created successfully.', 201);
    }

    public function show(Agent $agent): JsonResponse
    {
        return $this->success(new AgentResource($agent->load('organization')));
    }

    public function update(UpdateAgentRequest $request, Agent $agent): JsonResponse
    {
        $old = $agent->only(['name', 'phone_number', 'voice', 'direction', 'call_type', 'status']);
        $agent->update($request->validated());
        $this->auditLogger->log('agent.updated', $agent, $old, $agent->fresh()->only(['name', 'phone_number', 'voice', 'direction', 'call_type', 'status']));

        return $this->success(new AgentResource($agent->fresh('organization')), 'AI Agent updated successfully.');
    }

    public function destroy(Agent $agent): JsonResponse
    {
        $this->auditLogger->log('agent.deleted', $agent, $agent->only(['id', 'name']), null);
        $agent->delete();

        return $this->success(null, 'AI Agent deleted successfully.');
    }
}
