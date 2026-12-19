<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

abstract class Controller
{
    /**
     * @param  array<int, string>  $keys
     * @return array<string, mixed>
     */
    protected function extractFilterParams(Request $request, array $keys): array
    {
        return $request->only($keys);
    }

    /**
     * @param  array<string, mixed>  $rules
     * @param  array<string, string>  $messages
     * @return array<string, mixed>
     */
    protected function validateFilterQuery(Request $request, array $rules, array $messages = []): array
    {
        $mergedRules = array_merge([
            'department_id' => ['sometimes', 'nullable', 'integer', 'exists:departments,id'],
            'search' => ['sometimes', 'nullable', 'string', 'max:100'],
        ], $rules);

        $mergedMessages = array_merge([
            'department_id.integer' => 'Departemen yang dipilih tidak valid.',
            'department_id.exists' => 'Departemen tidak ditemukan.',
        ], $messages);

        return $request->validate($mergedRules, $mergedMessages);
    }

    protected function successResponse(mixed $data = null, string $message = 'Berhasil', int $statusCode = 200): JsonResponse
    {
        return response()->json([
            'status' => 'success',
            'message' => $message,
            'data' => $data,
        ], $statusCode);
    }

    protected function errorResponse(string $message = 'Terjadi kesalahan', int $statusCode = 400, mixed $data = null): JsonResponse
    {
        return response()->json([
            'status' => 'error',
            'message' => $message,
            'data' => $data,
        ], $statusCode);
    }
}
