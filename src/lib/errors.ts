import { NextResponse } from "next/server";

export class ApiError extends Error {
  constructor(public statusCode: number, message: string) {
    super(message);
  }
}

export function successResponse<T>(data: T, message = "Success", statusCode = 200) {
  return NextResponse.json({ success: true, statusCode, data, message }, {
    status: statusCode,
    headers: { "Cache-Control": "no-store" },
  });
}

export function errorResponse(message: string, statusCode = 500) {
  return NextResponse.json({ success: false, statusCode, data: null, message }, { status: statusCode });
}

export function handleApiError(error: unknown) {
  if (error instanceof ApiError) return errorResponse(error.message, error.statusCode);
  if (error instanceof SyntaxError) return errorResponse("Invalid request body.", 400);
  console.error(error);
  return errorResponse("Something went wrong. Please try again.", 500);
}
