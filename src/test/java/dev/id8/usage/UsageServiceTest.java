package dev.id8.usage;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.LocalDate;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class UsageServiceTest {
    private UsageService usage;

    @BeforeEach
    void loadDataset() throws Exception {
        usage = new UsageService(new ObjectMapper().findAndRegisterModules());
    }

    @Test
    void removesExactDuplicateButPreservesConflictingReadings() {
        assertEquals(240, usage.filter(null, null, null).size());
        assertEquals(8, usage.services().size());
        assertEquals(
                2,
                usage.filter(
                                "payments-api",
                                LocalDate.parse("2026-10-19"),
                                LocalDate.parse("2026-10-19"))
                        .size());
    }

    @Test
    void dateBoundsAreInclusiveAndErrorRateIsWeighted() {
        var response =
                usage.dashboard(
                        "auth-api", LocalDate.parse("2026-10-01"), LocalDate.parse("2026-10-02"));
        assertEquals(2, response.records().size());
        assertEquals(LocalDate.parse("2026-10-01"), response.records().getFirst().date());
        assertEquals(LocalDate.parse("2026-10-02"), response.records().getLast().date());
        assertEquals(361268L, response.summary().requests());
        assertEquals(669d / 361268d, response.summary().errorRate(), 1e-12);
    }

    @Test
    void rejectsReversedDatesAtServiceBoundary() {
        assertThrows(
                IllegalArgumentException.class,
                () ->
                        usage.filter(
                                null,
                                LocalDate.parse("2026-10-10"),
                                LocalDate.parse("2026-10-09")));
    }

    @Test
    void missingLatencyStaysNullAndNotesFollowSelection() {
        var response =
                usage.dashboard(
                        "auth-api", LocalDate.parse("2026-10-15"), LocalDate.parse("2026-10-15"));
        assertNull(response.summary().latestMeanP95Ms());
        assertEquals(1, response.dataNotes().size());
        assertFalse(response.dataNotes().getFirst().contains("cost"));
        assertEquals(1, response.regions().size());
    }

    @Test
    void emptySelectionReturnsNoNotesOrRegions() {
        var response = usage.dashboard("unknown", null, null);
        assertTrue(response.records().isEmpty());
        assertNull(response.summary().errorRate());
        assertTrue(response.dataNotes().isEmpty());
        assertTrue(response.regions().isEmpty());
        assertNull(response.summary().latestMeanP95Ms());
    }
}
