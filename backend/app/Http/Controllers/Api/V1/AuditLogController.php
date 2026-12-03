<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\AuditLogResource;
use App\Http\Traits\ApiResponse;
use App\Models\AuditLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AuditLogController extends Controller
{
    use ApiResponse;

    public function index(Request $request): JsonResponse
    {
        $query = AuditLog::with('admin');

        if ($action = $request->string('action')->trim()->value()) {
            $query->where('action', 'like', "%{$action}%");
        }

        if ($adminId = $request->input('admin_id')) {
            $query->where('admin_id', $adminId);
        }

        $perPage = min(max((int) $request->input('per_page', 20), 1), 100);
        $paginator = $query->orderByDesc('id')->paginate($perPage);

        return $this->paginated($paginator, AuditLogResource::collection($paginator->items()));
    }
}
