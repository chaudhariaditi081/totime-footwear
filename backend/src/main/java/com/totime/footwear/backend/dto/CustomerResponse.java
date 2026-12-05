package com.totime.footwear.backend.dto;

public record CustomerResponse(Long id, String name, String email, String phone, String role) {
}
