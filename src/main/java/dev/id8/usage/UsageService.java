package dev.id8.usage;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;

@Service
public class UsageService {
    private static final Logger LOGGER = LoggerFactory.getLogger(UsageService.class);
    private final List<UsageRecord> records;

    public UsageService(ObjectMapper mapper) throws IOException {
        try (var input = new ClassPathResource("service-usage.json").getInputStream()) {
            List<UsageRecord> raw = mapper.readValue(input, new TypeReference<>() {});
            records = raw.stream().map(this::normalize).distinct().toList();
            LOGGER.info(
                    "Loaded {} usage rows; removed {} duplicates; {} usable rows",
                    raw.size(),
                    raw.size() - records.size(),
                    records.size());
        }
    }

    private UsageRecord normalize(UsageRecord row) {
        return new UsageRecord(
                row.date(),
                row.service().trim().toLowerCase(Locale.ROOT),
                row.region(),
                row.requests(),
                row.errors(),
                row.p95Ms(),
                row.costUsd());
    }

    public List<UsageRecord> filter(String service, LocalDate from, LocalDate to) {
        validateRange(from, to);
        return records.stream()
                .filter(
                        row ->
                                service == null
                                        || service.isBlank()
                                        || row.service().equalsIgnoreCase(service))
                .filter(row -> from == null || !row.date().isBefore(from))
                .filter(row -> to == null || !row.date().isAfter(to))
                .sorted(Comparator.comparing(UsageRecord::date).thenComparing(UsageRecord::service))
                .toList();
    }

    public void validateRange(LocalDate from, LocalDate to) {
        if (from != null && to != null && to.isBefore(from)) {
            throw new IllegalArgumentException("The end date must be on or after the start date.");
        }
    }

    public UsageResponse dashboard(String service, LocalDate from, LocalDate to) {
        var rows = filter(service, from, to);
        return new UsageResponse(
                rows,
                summarize(rows),
                services(),
                rows.stream().map(UsageRecord::region).distinct().sorted().toList(),
                dataNotes(rows));
    }

    public List<String> services() {
        return records.stream().map(UsageRecord::service).distinct().sorted().toList();
    }

    private UsageSummary summarize(List<UsageRecord> rows) {
        long requests = rows.stream().mapToLong(UsageRecord::requests).sum();
        long errors = rows.stream().mapToLong(UsageRecord::errors).sum();
        LocalDate latest =
                rows.stream().map(UsageRecord::date).max(Comparator.naturalOrder()).orElse(null);
        var mean =
                rows.stream()
                        .filter(row -> row.date().equals(latest) && row.p95Ms() != null)
                        .mapToLong(UsageRecord::p95Ms)
                        .average();
        BigDecimal cost =
                rows.stream().map(UsageRecord::costUsd).reduce(BigDecimal.ZERO, BigDecimal::add);
        return new UsageSummary(
                rows.size(),
                requests,
                errors,
                requests == 0 ? null : (double) errors / requests,
                latest,
                mean.isPresent() ? mean.getAsDouble() : null,
                cost);
    }

    private List<String> dataNotes(List<UsageRecord> rows) {
        List<String> notes = new ArrayList<>();
        long missing = rows.stream().filter(row -> row.p95Ms() == null).count();
        long negativeCost = rows.stream().filter(row -> row.costUsd().signum() < 0).count();
        var groups =
                rows.stream()
                        .collect(
                                Collectors.groupingBy(
                                        row ->
                                                new MeasurementKey(
                                                        row.date(), row.service(), row.region()),
                                        Collectors.counting()));
        long collisions = groups.values().stream().filter(count -> count > 1).count();
        if (missing > 0) {
            notes.add(missing + " missing latency readings in this selection");
        }
        if (negativeCost > 0) {
            notes.add(negativeCost + " negative reported cost in this selection");
        }
        if (collisions > 0) {
            notes.add(collisions + " conflicting service/date/region group in this selection");
        }
        return List.copyOf(notes);
    }

    private record MeasurementKey(LocalDate date, String service, String region) {}
}
