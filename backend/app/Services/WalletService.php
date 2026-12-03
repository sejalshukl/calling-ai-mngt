<?php

namespace App\Services;

use App\Models\Organization;
use App\Models\Wallet;
use App\Models\WalletTransaction;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;
use RuntimeException;

class WalletService
{
    private const SCALE = 4;

    /**
     * Credit an organization's wallet atomically using decimal math and row locking.
     */
    public function credit(
        Organization $organization,
        string $amount,
        string $description = 'Wallet credit',
        ?string $referenceType = null,
        ?int $referenceId = null,
        string $type = 'credit',
    ): WalletTransaction {
        $normalizedAmount = $this->normalizePositiveAmount($amount);

        return DB::transaction(function () use ($organization, $normalizedAmount, $description, $referenceType, $referenceId, $type) {
            $wallet = $this->getLockedWallet($organization);
            $before = number_format((float) $wallet->balance, self::SCALE, '.', '');
            // Use raw string from DB attribute to avoid float conversion where possible
            $beforeRaw = $this->formatDecimal((string) $wallet->getRawOriginal('balance') ?: '0');
            $after = bcadd($beforeRaw, $normalizedAmount, self::SCALE);

            $wallet->balance = $after;
            $wallet->save();

            return WalletTransaction::create([
                'wallet_id' => $wallet->id,
                'type' => $type,
                'amount' => $normalizedAmount,
                'balance_before' => $beforeRaw,
                'balance_after' => $after,
                'reference_type' => $referenceType,
                'reference_id' => $referenceId,
                'description' => $description,
                'created_at' => now(),
            ]);
        });
    }

    /**
     * Debit an organization's wallet atomically, preventing negative balances unless allowed.
     */
    public function debit(
        Organization $organization,
        string $amount,
        string $description = 'Wallet debit',
        ?string $referenceType = null,
        ?int $referenceId = null,
        string $type = 'debit',
        bool $allowNegative = false,
    ): WalletTransaction {
        $normalizedAmount = $this->normalizePositiveAmount($amount);

        return DB::transaction(function () use ($organization, $normalizedAmount, $description, $referenceType, $referenceId, $type, $allowNegative) {
            $wallet = $this->getLockedWallet($organization);
            $beforeRaw = $this->formatDecimal((string) $wallet->getRawOriginal('balance') ?: '0');
            $after = bcsub($beforeRaw, $normalizedAmount, self::SCALE);

            if (! $allowNegative && bccomp($after, '0.0000', self::SCALE) < 0) {
                throw new RuntimeException('Insufficient wallet balance.');
            }

            $wallet->balance = $after;
            $wallet->save();

            return WalletTransaction::create([
                'wallet_id' => $wallet->id,
                'type' => $type,
                'amount' => $normalizedAmount,
                'balance_before' => $beforeRaw,
                'balance_after' => $after,
                'reference_type' => $referenceType,
                'reference_id' => $referenceId,
                'description' => $description,
                'created_at' => now(),
            ]);
        });
    }

    /**
     * Ensure the organization has a wallet row and lock it for update.
     */
    private function getLockedWallet(Organization $organization): Wallet
    {
        $wallet = Wallet::where('organization_id', $organization->id)->lockForUpdate()->first();

        if (! $wallet) {
            Wallet::firstOrCreate(
                ['organization_id' => $organization->id],
                ['balance' => '0.0000', 'currency' => 'USD']
            );
            $wallet = Wallet::where('organization_id', $organization->id)->lockForUpdate()->firstOrFail();
        }

        return $wallet;
    }

    private function normalizePositiveAmount(string $amount): string
    {
        $formatted = $this->formatDecimal($amount);

        if (bccomp($formatted, '0.0000', self::SCALE) <= 0) {
            throw new InvalidArgumentException('Amount must be greater than zero.');
        }

        return $formatted;
    }

    private function formatDecimal(string $value): string
    {
        if (! is_numeric($value)) {
            throw new InvalidArgumentException("Invalid decimal value: {$value}");
        }

        return bcadd($value, '0', self::SCALE);
    }
}
