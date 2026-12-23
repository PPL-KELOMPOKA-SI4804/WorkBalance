<?php

namespace App\Http\Requests\Api\V1;

use Carbon\Carbon;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class AnalyticsTrendsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'department_id' => ['nullable', 'integer', 'exists:departments,id'],
            'period_from' => ['nullable', 'string', 'regex:/^\d{4}-(0[1-9]|1[0-2])$/'],
            'period_to' => ['nullable', 'string', 'regex:/^\d{4}-(0[1-9]|1[0-2])$/'],
            'months' => ['nullable', 'integer', 'min:2', 'max:12'],
            'granularity' => ['nullable', 'in:monthly,weekly'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator) {
            $from = $this->input('period_from');
            $to = $this->input('period_to');

            if (is_string($from) && is_string($to)
                && preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $from) === 1
                && preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $to) === 1) {
                if ($to < $from) {
                    $validator->errors()->add('period_to', 'Periode akhir tidak boleh lebih awal dari periode awal.');

                    return;
                }

                $start = Carbon::createFromFormat('!Y-m', $from)->startOfMonth();
                $end = Carbon::createFromFormat('!Y-m', $to)->startOfMonth();
                $monthSpan = (($end->year - $start->year) * 12) + ($end->month - $start->month) + 1;

                if ($monthSpan > 12) {
                    $validator->errors()->add('period_to', 'Rentang perbandingan tren maksimal 12 bulan.');
                }
            }
        });
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'department_id.integer' => 'Departemen yang dipilih tidak valid.',
            'department_id.exists' => 'Departemen tidak ditemukan.',
            'period_from.regex' => 'Format periode awal harus YYYY-MM (contoh: 2026-09).',
            'period_to.regex' => 'Format periode akhir harus YYYY-MM (contoh: 2026-12).',
            'months.integer' => 'Jumlah bulan harus berupa bilangan bulat.',
            'months.min' => 'Rentang perbandingan tren minimal 2 bulan.',
            'months.max' => 'Rentang perbandingan tren maksimal 12 bulan.',
            'granularity.in' => 'Granularitas tren harus bernilai monthly atau weekly.',
        ];
    }
}
