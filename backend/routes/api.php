<?php

use App\Http\Controllers\Api\V1\AgentController;
use App\Http\Controllers\Api\V1\AuditLogController;
use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\CampaignController;
use App\Http\Controllers\Api\V1\DashboardController;
use App\Http\Controllers\Api\V1\FinanceController;
use App\Http\Controllers\Api\V1\OrganizationController;
use App\Http\Controllers\Api\V1\PackageController;
use App\Http\Controllers\Api\V1\PaymentController;
use App\Http\Controllers\Api\V1\PaymentGatewayController;
use App\Http\Controllers\Api\V1\RoleController;
use App\Http\Controllers\Api\V1\WalletController;
use App\Http\Controllers\Api\V1\WebhookController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    Route::get('/health', function () {
        return response()->json([
            'success' => true,
            'message' => 'Call Force AI API is running.',
            'data' => [
                'status' => 'ok',
                'timestamp' => now()->toIso8601String(),
            ],
        ]);
    });

    // Public Stripe Webhook (signature-verified & idempotent)
    Route::post('/webhooks/stripe', [WebhookController::class, 'stripe']);

    Route::prefix('auth')->group(function () {
        Route::post('/login', [AuthController::class, 'login']);

        Route::middleware('auth:sanctum')->group(function () {
            Route::get('/me', [AuthController::class, 'me']);
            Route::post('/logout', [AuthController::class, 'logout']);
        });
    });

    Route::middleware('auth:sanctum')->group(function () {
        // Dashboard Analytics
        Route::get('/dashboard/summary', [DashboardController::class, 'summary'])
            ->middleware('permission:dashboard.view');

        // Organizations
        Route::get('/organizations/export', [OrganizationController::class, 'export'])
            ->middleware('permission:organizations.export');
        Route::post('/organizations/bulk-action', [OrganizationController::class, 'bulkAction'])
            ->middleware('permission:organizations.delete');
        Route::get('/organizations', [OrganizationController::class, 'index'])
            ->middleware('permission:organizations.view');
        Route::post('/organizations', [OrganizationController::class, 'store'])
            ->middleware('permission:organizations.create');
        Route::get('/organizations/{organization}', [OrganizationController::class, 'show'])
            ->middleware('permission:organizations.view');
        Route::put('/organizations/{organization}', [OrganizationController::class, 'update'])
            ->middleware('permission:organizations.update');
        Route::delete('/organizations/{organization}', [OrganizationController::class, 'destroy'])
            ->middleware('permission:organizations.delete');

        // AI Agents
        Route::get('/agents', [AgentController::class, 'index'])
            ->middleware('permission:agents.view');
        Route::post('/agents', [AgentController::class, 'store'])
            ->middleware('permission:agents.create');
        Route::get('/agents/{agent}', [AgentController::class, 'show'])
            ->middleware('permission:agents.view');
        Route::put('/agents/{agent}', [AgentController::class, 'update'])
            ->middleware('permission:agents.update');
        Route::delete('/agents/{agent}', [AgentController::class, 'destroy'])
            ->middleware('permission:agents.delete');

        // Packages
        Route::get('/packages', [PackageController::class, 'index'])
            ->middleware('permission:packages.view');
        Route::get('/packages/{package}', [PackageController::class, 'show'])
            ->middleware('permission:packages.view');
        Route::post('/packages', [PackageController::class, 'store'])
            ->middleware('permission:packages.manage');
        Route::put('/packages/{package}', [PackageController::class, 'update'])
            ->middleware('permission:packages.manage');
        Route::delete('/packages/{package}', [PackageController::class, 'destroy'])
            ->middleware('permission:packages.manage');

        // Wallets
        Route::get('/wallets', [WalletController::class, 'index'])
            ->middleware('permission:wallets.view');
        Route::get('/wallets/{organization}', [WalletController::class, 'show'])
            ->middleware('permission:wallets.view');
        Route::post('/wallets/{organization}/adjust', [WalletController::class, 'adjust'])
            ->middleware('permission:wallets.adjust');

        // Payments & Stripe Gateway
        Route::get('/payments', [PaymentController::class, 'index'])
            ->middleware('permission:payments.view');
        Route::post('/payments/checkout', [PaymentController::class, 'checkout'])
            ->middleware('permission:payments.checkout');
        Route::get('/payment-gateways/stripe', [PaymentGatewayController::class, 'showStripe'])
            ->middleware('permission:payments.gateway');
        Route::put('/payment-gateways/stripe', [PaymentGatewayController::class, 'updateStripe'])
            ->middleware('permission:payments.gateway');

        // Finance Ledger
        Route::get('/finance/transactions', [FinanceController::class, 'transactions'])
            ->middleware('permission:finance.view');
        Route::get('/finance/summary', [FinanceController::class, 'summary'])
            ->middleware('permission:finance.view');
        Route::get('/finance/export', [FinanceController::class, 'export'])
            ->middleware('permission:finance.export');

        // Outbound Campaigns
        Route::get('/campaigns', [CampaignController::class, 'index'])
            ->middleware('permission:campaigns.view');
        Route::get('/campaigns/{campaign}', [CampaignController::class, 'show'])
            ->middleware('permission:campaigns.view');
        Route::get('/campaigns/{campaign}/contacts', [CampaignController::class, 'contacts'])
            ->middleware('permission:campaigns.view');
        Route::post('/campaigns', [CampaignController::class, 'store'])
            ->middleware('permission:campaigns.manage');
        Route::post('/campaigns/{campaign}/import', [CampaignController::class, 'import'])
            ->middleware('permission:campaigns.manage');
        Route::post('/campaigns/{campaign}/start', [CampaignController::class, 'start'])
            ->middleware('permission:campaigns.manage');
        Route::post('/campaigns/{campaign}/pause', [CampaignController::class, 'pause'])
            ->middleware('permission:campaigns.manage');
        Route::post('/campaigns/{campaign}/resume', [CampaignController::class, 'resume'])
            ->middleware('permission:campaigns.manage');
        Route::post('/campaigns/{campaign}/stop', [CampaignController::class, 'stop'])
            ->middleware('permission:campaigns.manage');

        // Audit Logs
        Route::get('/audit-logs', [AuditLogController::class, 'index'])
            ->middleware('permission:audit_logs.view');

        // Roles, Permissions & Admin Users
        Route::middleware('permission:roles.manage')->group(function () {
            Route::get('/roles', [RoleController::class, 'index']);
            Route::post('/roles', [RoleController::class, 'store']);
            Route::put('/roles/{role}/permissions', [RoleController::class, 'syncPermissions']);
            Route::get('/admins', [RoleController::class, 'admins']);
            Route::post('/admins', [RoleController::class, 'storeAdmin']);
            Route::put('/admins/{admin}', [RoleController::class, 'updateAdmin']);
        });
    });
});
