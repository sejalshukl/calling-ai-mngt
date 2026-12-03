<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Payment\CreateCheckoutRequest;
use App\Http\Resources\PaymentResource;
use App\Http\Traits\ApiResponse;
use App\Models\Organization;
use App\Models\Package;
use App\Models\Payment;
use App\Services\StripeService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use RuntimeException;

class PaymentController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly StripeService $stripeService) {}

    public function index(Request $request): JsonResponse
    {
        $query = Payment::with(['organization', 'packagePurchase.package']);

        if ($orgId = $request->input('organization_id')) {
            $query->where('organization_id', $orgId);
        }

        if ($status = $request->string('status')->trim()->value()) {
            $query->where('status', $status);
        }

        if ($search = $request->string('search')->trim()->value()) {
            $query->where(function ($q) use ($search) {
                $q->where('stripe_session_id', 'like', "%{$search}%")
                    ->orWhere('stripe_payment_intent_id', 'like', "%{$search}%")
                    ->orWhereHas('organization', fn ($oq) => $oq->where('name', 'like', "%{$search}%"));
            });
        }

        $perPage = min(max((int) $request->input('per_page', 15), 1), 100);
        $paginator = $query->orderByDesc('id')->paginate($perPage);

        return $this->paginated($paginator, PaymentResource::collection($paginator->items()));
    }

    public function checkout(CreateCheckoutRequest $request): JsonResponse
    {
        $data = $request->validated();
        $organization = Organization::findOrFail($data['organization_id']);
        $package = Package::findOrFail($data['package_id']);

        $frontendUrl = rtrim((string) config('app.frontend_url', env('FRONTEND_URL', 'http://localhost:5173')), '/');
        $successUrl = $data['success_url'] ?? "{$frontendUrl}/payments?checkout=success";
        $cancelUrl = $data['cancel_url'] ?? "{$frontendUrl}/payments?checkout=cancelled";

        try {
            $result = $this->stripeService->createCheckoutSession(
                organization: $organization,
                package: $package,
                successUrl: $successUrl,
                cancelUrl: $cancelUrl,
            );
        } catch (RuntimeException $e) {
            return $this->error($e->getMessage(), 422);
        }

        return $this->success([
            'checkout_url' => $result['checkout_url'],
            'session_id' => $result['session_id'],
            'payment' => new PaymentResource($result['payment']),
        ], 'Stripe Checkout session created.', 201);
    }
}
