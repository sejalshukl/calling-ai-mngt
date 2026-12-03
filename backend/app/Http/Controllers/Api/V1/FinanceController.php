<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\CallTransactionResource;
use App\Http\Traits\ApiResponse;
use App\Models\CallTransaction;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

class FinanceController extends Controller
{
    use ApiResponse;

    public function transactions(Request $request): JsonResponse
    {
        $query = $this->filteredQuery($request)->with(['organization', 'agent']);

        $perPage = min(max((int) $request->input('per_page', 20), 1), 100);
        $paginator = $query->orderByDesc('called_at')->orderByDesc('id')->paginate($perPage);

        return $this->paginated($paginator, CallTransactionResource::collection($paginator->items()));
    }

    public function summary(Request $request): JsonResponse
    {
        $baseQuery = $this->filteredQuery($request);

        $totals = (clone $baseQuery)->selectRaw('
            COUNT(*) as total_calls,
            COALESCE(SUM(duration_seconds), 0) as total_duration_seconds,
            COALESCE(SUM(cost), 0) as total_cost,
            COALESCE(SUM(revenue), 0) as total_revenue,
            COALESCE(SUM(profit), 0) as total_profit
        ')->first();

        $totalRevenue = bcadd((string) ($totals->total_revenue ?? '0'), '0', 4);
        $totalProfit = bcadd((string) ($totals->total_profit ?? '0'), '0', 4);
        $overallMargin = bccomp($totalRevenue, '0.0000', 4) > 0
            ? bcmul(bcdiv($totalProfit, $totalRevenue, 6), '100', 2)
            : '0.00';

        $byOrganization = (clone $baseQuery)
            ->join('organizations', 'organizations.id', '=', 'call_transactions.organization_id')
            ->selectRaw('
                call_transactions.organization_id,
                organizations.name as organization_name,
                COUNT(*) as calls,
                COALESCE(SUM(call_transactions.cost), 0) as cost,
                COALESCE(SUM(call_transactions.revenue), 0) as revenue,
                COALESCE(SUM(call_transactions.profit), 0) as profit
            ')
            ->groupBy('call_transactions.organization_id', 'organizations.name')
            ->orderByDesc('revenue')
            ->get()
            ->map(function ($row) {
                $rev = bcadd((string) $row->revenue, '0', 4);
                $prof = bcadd((string) $row->profit, '0', 4);
                $margin = bccomp($rev, '0.0000', 4) > 0
                    ? bcmul(bcdiv($prof, $rev, 6), '100', 2)
                    : '0.00';

                return [
                    'organization_id' => $row->organization_id,
                    'organization_name' => $row->organization_name,
                    'calls' => (int) $row->calls,
                    'cost' => bcadd((string) $row->cost, '0', 4),
                    'revenue' => $rev,
                    'profit' => $prof,
                    'margin_percentage' => $margin,
                ];
            });

        return $this->success([
            'totals' => [
                'total_calls' => (int) ($totals->total_calls ?? 0),
                'total_duration_seconds' => (int) ($totals->total_duration_seconds ?? 0),
                'total_cost' => bcadd((string) ($totals->total_cost ?? '0'), '0', 4),
                'total_revenue' => $totalRevenue,
                'total_profit' => $totalProfit,
                'margin_percentage' => $overallMargin,
            ],
            'by_organization' => $byOrganization,
        ]);
    }

    public function export(Request $request): StreamedResponse
    {
        $rows = $this->filteredQuery($request)
            ->with(['organization', 'agent'])
            ->orderByDesc('called_at')
            ->limit(10000)
            ->get();

        return response()->streamDownload(function () use ($rows) {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['ID', 'Organization', 'Agent', 'Direction', 'Call Type', 'From', 'To', 'Duration (s)', 'Cost', 'Revenue', 'Profit', 'Status', 'Called At']);
            foreach ($rows as $row) {
                fputcsv($out, [
                    $row->id,
                    $row->organization?->name,
                    $row->agent?->name,
                    $row->direction,
                    $row->call_type,
                    $row->from_number,
                    $row->to_number,
                    $row->duration_seconds,
                    $row->cost,
                    $row->revenue,
                    $row->profit,
                    $row->status,
                    $row->called_at?->toDateTimeString(),
                ]);
            }
            fclose($out);
        }, 'finance-ledger.csv', ['Content-Type' => 'text/csv']);
    }

    private function filteredQuery(Request $request)
    {
        $query = CallTransaction::query();

        if ($orgId = $request->input('organization_id')) {
            $query->where('organization_id', $orgId);
        }

        if ($from = $request->input('from_date')) {
            $query->whereDate('called_at', '>=', $from);
        }

        if ($to = $request->input('to_date')) {
            $query->whereDate('called_at', '<=', $to);
        }

        if ($pl = $request->string('profit_type')->trim()->value()) {
            if ($pl === 'profit') {
                $query->where('profit', '>', 0);
            } elseif ($pl === 'loss') {
                $query->where('profit', '<', 0);
            } elseif ($pl === 'breakeven') {
                $query->where('profit', '=', 0);
            }
        }

        return $query;
    }
}
