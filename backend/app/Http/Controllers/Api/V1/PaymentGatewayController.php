<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Payment\UpdateStripeGatewayRequest;
use App\Http\Resources\PaymentGatewayResource;
use App\Http\Traits\ApiResponse;
use App\Models\PaymentGateway;
use Illuminate\Http\JsonResponse;

class PaymentGatewayController extends Controller
{
    use ApiResponse;

    public function showStripe(): JsonResponse
    {
        $gateway = PaymentGateway::firstOrCreate(
            ['provider' => 'stripe'],
            ['is_active' => true, 'mode' => 'test']
        );

        return $this->success(new PaymentGatewayResource($gateway));
    }

    public function updateStripe(UpdateStripeGatewayRequest $request): JsonResponse
    {
        $gateway = PaymentGateway::firstOrCreate(
            ['provider' => 'stripe'],
            ['is_active' => true, 'mode' => 'test']
        );

        $data = $request->validated();

        // Only update secret keys if non-empty values were explicitly submitted
        if (array_key_exists('secret_key', $data) && ($data['secret_key'] === null || $data['secret_key'] === '')) {
            unset($data['secret_key']);
        }
        if (array_key_exists('webhook_secret', $data) && ($data['webhook_secret'] === null || $data['webhook_secret'] === '')) {
            unset($data['webhook_secret']);
        }

        $gateway->update($data);

        return $this->success(new PaymentGatewayResource($gateway->fresh()), 'Stripe gateway settings updated.');
    }
}
