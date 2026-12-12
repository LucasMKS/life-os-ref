package com.lifeos.modules.reading.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record BookNoteRequest(
        @NotBlank @Size(max = 500) String note,
        String noteType,
        Integer pageNumber
) {}
