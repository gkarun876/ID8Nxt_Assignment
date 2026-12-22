package dev.id8.usage;

import java.util.List;

public record UsageResponse(
        List<UsageRecord> records,
        UsageSummary summary,
        List<String> services,
        List<String> regions,
        List<String> dataNotes) {}
