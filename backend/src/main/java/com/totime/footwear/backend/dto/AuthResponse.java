package com.totime.footwear.backend.dto;

public record AuthResponse(String accessToken, String tokenType, long expiresIn, CustomerResponse customer) {
}
