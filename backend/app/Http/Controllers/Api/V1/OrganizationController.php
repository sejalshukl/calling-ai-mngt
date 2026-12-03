<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Organization\BulkOrganizationActionRequest;
use App\Http\Requests\Organization\StoreOrganizationRequest;
use App\Http\Requests\Organization\UpdateOrganizationRequest;
use App\Http\Resources\OrganizationResource;
use App\Http\Resources\WalletTransactionResource;
use App\Http\Traits\ApiResponse;
use App\Models\Organization;
use App\Models\Wallet;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\StreamedResponse;

class OrganizationController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly AuditLogger $auditLogger) {}

    public function index(Request $request): JsonResponse
    {
        $query = $this->filteredQuery($request)->with('wallet')->withCount('agents');

        $perPage = min(max((int) $request->input('per_page', 15), 1), 100);
        $paginator = $query->orderByDesc('id')->paginate($perPage);

        return $this->paginated($paginator, OrganizationResource::collection($paginator->items()));
    }

    public function store(StoreOrganizationRequest $request): JsonResponse
    {
        $data = $request->validated();
        $data['slug'] = $data['slug'] ?? $this->uniqueSlug($data['name']);
        $data['status'] = $data['status'] ?? 'active';
        $data['concurrency_limit'] = $data['concurrency_limit'] ?? 5;

        $org = Organization::create($data);
        Wallet::firstOrCreate(['organization_id' => $org->id], ['balance' => '0.0000', 'currency' => 'USD']);

        $this->auditLogger->log('organization.created', $org, null, $org->toArray());

        return $this->success(
            new OrganizationResource($org->load('wallet')->loadCount('agents')),
            'Organization created successfully.',
            201
        );
    }

    public function show(Organization $organization): JsonResponse
    {
        $organization->load(['wallet', 'agents' => fn ($q) => $q->orderByDesc('id')])->loadCount('agents');

        $transactions = $organization->wallet
            ? $organization->wallet->transactions()->orderByDesc('id')->limit(20)->get()
            : collect();

        return $this->success([
            'organization' => new OrganizationResource($organization),
            'recent_transactions' => WalletTransactionResource::collection($transactions),
        ]);
    }

    public function update(UpdateOrganizationRequest $request, Organization $organization): JsonResponse
    {
        $old = $organization->only(['name', 'email', 'status', 'concurrency_limit', 'features']);
        $organization->update($request->validated());

        $this->auditLogger->log('organization.updated', $organization, $old, $organization->fresh()->only(['name', 'email', 'status', 'concurrency_limit', 'features']));

        return $this->success(
            new OrganizationResource($organization->fresh(['wallet'])->loadCount('agents')),
            'Organization updated successfully.'
        );
    }

    public function destroy(Organization $organization): JsonResponse
    {
        $this->auditLogger->log('organization.deleted', $organization, $organization->only(['id', 'name', 'status']), null);
        $organization->delete();

        return $this->success(null, 'Organization deleted successfully.');
    }

    public function bulkAction(BulkOrganizationActionRequest $request): JsonResponse
    {
        $data = $request->validated();
        $orgs = Organization::whereIn('id', $data['ids'])->get();

        foreach ($orgs as $org) {
            if ($data['action'] === 'activate') {
                $org->update(['status' => 'active']);
            } elseif ($data['action'] === 'deactivate') {
                $org->update(['status' => 'inactive']);
            } elseif ($data['action'] === 'delete') {
                $org->delete();
            }
        }

        $this->auditLogger->log("organization.bulk_{$data['action']}", null, null, ['ids' => $data['ids']]);

        return $this->success(['affected' => $orgs->count()], 'Bulk action completed.');
    }

    public function export(Request $request): StreamedResponse
    {
        $orgs = $this->filteredQuery($request)->with('wallet')->withCount('agents')->orderBy('id')->get();

        return response()->streamDownload(function () use ($orgs) {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['ID', 'Name', 'Slug', 'Email', 'Status', 'Concurrency Limit', 'Agents', 'Wallet Balance', 'Created At']);
            foreach ($orgs as $org) {
                fputcsv($out, [
                    $org->id,
                    $org->name,
                    $org->slug,
                    $org->email,
                    $org->status,
                    $org->concurrency_limit,
                    $org->agents_count,
                    $org->wallet?->balance ?? '0.0000',
                    $org->created_at?->toDateTimeString(),
                ]);
            }
            fclose($out);
        }, 'organizations.csv', ['Content-Type' => 'text/csv']);
    }

    private function filteredQuery(Request $request)
    {
        $query = Organization::query();

        if ($search = $request->string('search')->trim()->value()) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('slug', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%");
            });
        }

        if ($status = $request->string('status')->trim()->value()) {
            $query->where('status', $status);
        }

        if ($from = $request->input('from_date')) {
            $query->whereDate('created_at', '>=', $from);
        }

        if ($to = $request->input('to_date')) {
            $query->whereDate('created_at', '<=', $to);
        }

        if ($feature = $request->string('feature')->trim()->value()) {
            $query->whereJsonContains('features', $feature);
        }

        return $query;
    }

    private function uniqueSlug(string $name): string
    {
        $base = Str::slug($name);
        $slug = $base;
        $counter = 1;

        while (Organization::withTrashed()->where('slug', $slug)->exists()) {
            $slug = "{$base}-{$counter}";
            $counter++;
        }

        return $slug;
    }
}
