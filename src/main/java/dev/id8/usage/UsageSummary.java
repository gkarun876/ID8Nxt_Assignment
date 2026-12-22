package dev.id8.usage;

import java.math.BigDecimal;
import java.time.LocalDate;

public record UsageSummary(
        int recordCount,
        long requests,
        long errors,
        Double errorRate,
        LocalDate latestDate,
        Double latestMeanP95Ms,
        BigDecimal costUsd) {}
