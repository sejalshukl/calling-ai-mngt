<?php

namespace App\Services;

class FakeDialerService
{
    public const OUTCOMES = ['answered', 'declined', 'failed', 'unanswered'];

    /**
     * Simulate an outbound AI call without making any real phone calls.
     *
     * @return array{status: string, duration_seconds: int, cost: string, revenue: string, profit: string, error_message: ?string}
     */
    public function dial(string $fromNumber, string $toNumber): array
    {
        $status = self::OUTCOMES[array_rand(self::OUTCOMES)];

        $durationSeconds = match ($status) {
            'answered' => random_int(15, 240),
            'declined' => random_int(2, 8),
            default => 0,
        };

        $minutes = bcdiv((string) $durationSeconds, '60', 4);
        $costPerMinute = '0.0350';
        $revenuePerMinute = '0.0900';

        $cost = $durationSeconds > 0
            ? bcmul($minutes, $costPerMinute, 4)
            : ($status === 'failed' ? '0.0050' : '0.0000');

        $revenue = $status === 'answered'
            ? bcmul($minutes, $revenuePerMinute, 4)
            : '0.0000';

        $profit = bcsub($revenue, $cost, 4);

        $errorMessage = match ($status) {
            'failed' => 'Simulated carrier/SIP failure',
            'declined' => 'Callee declined the call',
            'unanswered' => 'No answer after ring timeout',
            default => null,
        };

        return [
            'status' => $status,
            'duration_seconds' => $durationSeconds,
            'cost' => $cost,
            'revenue' => $revenue,
            'profit' => $profit,
            'error_message' => $errorMessage,
        ];
    }
}
