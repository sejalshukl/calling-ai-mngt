<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Wallet\AdjustWalletRequest;
use App\Http\Resources\WalletResource;
use App\Http\Resources\WalletTransactionResource;
use App\Http\Traits\ApiResponse;
use App\Models\Organization;
use App\Models\Wallet;
use App\Services\WalletService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use RuntimeException;

class WalletController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly WalletService $walletService) {}

    public function index(Request $request): JsonResponse
    {
        $query = Wallet::with('organization');

        if ($search = $request->string('search')->trim()->value()) {
            $query->whereHas('organization', function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('slug', 'like', "%{$search}%");
            });
        }

        $perPage = min(max((int) $request->input('per_page', 15), 1), 100);
        $paginator = $query->orderByDesc('balance')->paginate($perPage);

        return $this->paginated($paginator, WalletResource::collection($paginator->items()));
    }

    public function show(Request $request, Organization $organization): JsonResponse
    {
        $wallet = Wallet::firstOrCreate(
            ['organization_id' => $organization->id],
            ['balance' => '0.0000', 'currency' => 'USD']
        );
        $wallet->load('organization');

        $perPage = min(max((int) $request->input('per_page', 15), 1), 100);
        $transactions = $wallet->transactions()
            ->orderByDesc('id')
            ->paginate($perPage);

        return $this->success([
            'wallet' => new WalletResource($wallet),
            'transactions' => WalletTransactionResource::collection($transactions->items()),
            'meta' => [
                'current_page' => $transactions->currentPage(),
                'last_page' => $transactions->lastPage(),
                'per_page' => $transactions->perPage(),
                'total' => $transactions->total(),
            ],
        ]);
    }

    public function adjust(AdjustWalletRequest $request, Organization $organization): JsonResponse
    {
        $data = $request->validated();

        try {
            $transaction = $data['direction'] === 'credit'
                ? $this->walletService->credit(
                    organization: $organization,
                    amount: (string) $data['amount'],
                    description: $data['description'],
                    referenceType: 'admin_adjustment',
                    referenceId: $request->user()?->id,
                    type: 'adjustment',
                )
                : $this->walletService->debit(
                    organization: $organization,
                    amount: (string) $data['amount'],
                    description: $data['description'],
                    referenceType: 'admin_adjustment',
                    referenceId: $request->user()?->id,
                    type: 'adjustment',
                );
        } catch (RuntimeException $e) {
            return $this->error($e->getMessage(), 422);
        }

        $wallet = Wallet::with('organization')->where('organization_id', $organization->id)->firstOrFail();

        return $this->success([
            'wallet' => new WalletResource($wallet),
            'transaction' => new WalletTransactionResource($transaction),
        ], 'Wallet adjusted successfully.');
    }
}
