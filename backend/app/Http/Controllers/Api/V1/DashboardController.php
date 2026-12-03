<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Traits\ApiResponse;
use App\Models\Agent;
use App\Models\CallTransaction;
use App\Models\Organization;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    use ApiResponse;

    public function summary(Request $request): JsonResponse
    {
        $from = $request->input('from_date');
        $to = $request->input('to_date');

        $orgCounts = Organization::selectRaw("
            SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active_organizations,
            SUM(CASE WHEN status = 'inactive' THEN 1 ELSE 0 END) as inactive_organizations
        ")->first();

        $activeAgents = Agent::where('status', 'active')->count();

        $callQuery = CallTransaction::query();
        if ($from) {
            $callQuery->whereDate('called_at', '>=', $from);
        }
        if ($to) {
            $callQuery->whereDate('called_at', '<=', $to);
        }

        $callStats = $callQuery->selectRaw('
            COUNT(*) as total_calls,
            COALESCE(SUM(revenue), 0) as total_revenue,
            COALESCE(SUM(cost), 0) as total_cost,
            COALESCE(SUM(profit), 0) as total_profit
        ')->first();

        $driver = DB::getDriverName();
        $monthExpr = $driver === 'sqlite'
            ? "strftime('%Y-%m', called_at)"
            : "DATE_FORMAT(called_at, '%Y-%m')";

        $chartQuery = CallTransaction::query();
        if ($from) {
            $chartQuery->whereDate('called_at', '>=', $from);
        }
        if ($to) {
            $chartQuery->whereDate('called_at', '<=', $to);
        }

        $monthlySeries = $chartQuery
            ->selectRaw("{$monthExpr} as month, COUNT(*) as calls, COALESCE(SUM(revenue), 0) as revenue, COALESCE(SUM(cost), 0) as cost, COALESCE(SUM(profit), 0) as profit")
            ->groupByRaw($monthExpr)
            ->orderByRaw("{$monthExpr} asc")
            ->limit(12)
            ->get()
            ->map(fn ($row) => [
                'month' => $row->month,
                'calls' => (int) $row->calls,
                'revenue' => bcadd((string) $row->revenue, '0', 2),
                'cost' => bcadd((string) $row->cost, '0', 2),
                'profit' => bcadd((string) $row->profit, '0', 2),
            ]);

        return $this->success([
            'active_organizations' => (int) ($orgCounts->active_organizations ?? 0),
            'inactive_organizations' => (int) ($orgCounts->inactive_organizations ?? 0),
            'active_agents' => $activeAgents,
            'total_calls' => (int) ($callStats->total_calls ?? 0),
            'total_revenue' => bcadd((string) ($callStats->total_revenue ?? '0'), '0', 4),
            'total_cost' => bcadd((string) ($callStats->total_cost ?? '0'), '0', 4),
            'total_profit' => bcadd((string) ($callStats->total_profit ?? '0'), '0', 4),
            'monthly_series' => $monthlySeries,
        ]);
    }
}
