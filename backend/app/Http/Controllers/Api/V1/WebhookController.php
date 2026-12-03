<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Traits\ApiResponse;
use App\Services\StripeService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Throwable;

class WebhookController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly StripeService $stripeService) {}

    public function stripe(Request $request): JsonResponse
    {
        $rawPayload = $request->getContent();
        $signature = $request->header('Stripe-Signature');

        try {
            $verified = $this->stripeService->verifyWebhookSignature($rawPayload, $signature);
        } catch (Throwable) {
            return $this->error('Webhook signature verification failed.', 400);
        }

        if (! $verified) {
            return $this->error('Invalid Stripe webhook signature.', 400);
        }

        $payload = json_decode($rawPayload, true);
        if (! is_array($payload)) {
            return $this->error('Invalid JSON payload.', 400);
        }

        $result = $this->stripeService->handleWebhookEvent($payload);

        return $this->success([
            'event_id' => $result['event']->stripe_event_id,
            'idempotent_skip' => $result['idempotent_skip'],
            'status' => $result['event']->status,
        ], $result['idempotent_skip'] ? 'Webhook already processed.' : 'Webhook processed.');
    }
}
