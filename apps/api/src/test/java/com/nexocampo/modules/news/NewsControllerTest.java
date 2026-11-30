package com.nexocampo.modules.news;

import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.nexocampo.modules.identity.JwtAuthenticationFilter;
import com.nexocampo.modules.identity.Role;
import com.nexocampo.modules.identity.User;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.FilterType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(
        controllers = NewsController.class,
        excludeFilters = @ComponentScan.Filter(type = FilterType.ASSIGNABLE_TYPE, classes = JwtAuthenticationFilter.class))
@AutoConfigureMockMvc(addFilters = false)
class NewsControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private NewsFeedService newsFeedService;

    private User user;

    @BeforeEach
    void principal() {
        user = new User();
        ReflectionTestUtils.setField(user, "id", UUID.randomUUID());
        user.setName("Ana");
        user.setEmail("ana@nexocampo.local");
        user.setPasswordHash("hash");
        user.setRole(Role.PRODUTOR);
        SecurityContextHolder.getContext()
                .setAuthentication(new UsernamePasswordAuthenticationToken(user, null, List.of()));
    }

    @AfterEach
    void clear() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void listsTheDayWindowByTime() throws Exception {
        when(newsFeedService.list("24h"))
                .thenReturn(new NewsDtos.Resposta("24h", List.of("Canal Rural", "Agrolink"), List.of(new NewsDtos.Item(
                        UUID.randomUUID(),
                        "A soja subiu hoje.",
                        "Canal Rural",
                        "TEXTO",
                        OffsetDateTime.parse("2026-11-27T10:00:00Z"),
                        "https://www.canalrural.com.br/soja",
                        UUID.randomUUID(),
                        List.of("Conab")))));

        mockMvc.perform(get("/api/noticias").param("janela", "24h"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.janela").value("24h"))
                .andExpect(jsonPath("$.veiculos[1]").value("Agrolink"))
                .andExpect(jsonPath("$.itens[0].resumo").value("A soja subiu hoje."))
                .andExpect(jsonPath("$.itens[0].url").value("https://www.canalrural.com.br/soja"));

        verify(newsFeedService).list("24h");
    }

    @Test
    void rejectsAnUnknownWindow() throws Exception {
        mockMvc.perform(get("/api/noticias").param("janela", "ano"))
                .andExpect(status().isBadRequest());
    }
}
