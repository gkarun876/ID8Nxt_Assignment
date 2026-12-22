package dev.id8.usage;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(UsageController.class)
@Import(UsageService.class)
class UsageControllerTest {
    @Autowired private MockMvc mockMvc;

    @Test
    void rejectsReversedDatesWithActionableMessage() throws Exception {
        mockMvc.perform(get("/api/usage").param("from", "2026-10-02").param("to", "2026-10-01"))
                .andExpect(status().isBadRequest())
                .andExpect(
                        jsonPath("$.message")
                                .value("The end date must be on or after the start date."));
    }

    @Test
    void rejectsMalformedDate() throws Exception {
        mockMvc.perform(get("/api/usage").param("from", "not-a-date"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void includesBothBoundsWhenTheyAreTheSameDay() throws Exception {
        mockMvc.perform(
                        get("/api/usage")
                                .param("service", "auth-api")
                                .param("from", "2026-10-01")
                                .param("to", "2026-10-01"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.records.length()").value(1))
                .andExpect(jsonPath("$.records[0].date").value("2026-10-01"))
                .andExpect(jsonPath("$.records[0].p95_ms").value(89))
                .andExpect(jsonPath("$.summary.requests").value(179502));
    }
}
