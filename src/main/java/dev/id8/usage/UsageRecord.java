package dev.id8.usage;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.math.BigDecimal;
import java.time.LocalDate;

public record UsageRecord(
        LocalDate date,
        String service,
        String region,
        long requests,
        long errors,
        @JsonProperty("p95_ms") Long p95Ms,
        @JsonProperty("cost_usd") BigDecimal costUsd) {}
