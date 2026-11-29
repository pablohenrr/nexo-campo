package com.nexocampo.modules.activity;

import com.nexocampo.modules.identity.User;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/talhoes/{talhaoId}/atividades")
public class ActivityController {

    private final ActivityService activityService;

    public ActivityController(ActivityService activityService) {
        this.activityService = activityService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ActivityService.ActivityResponse create(
            @PathVariable UUID talhaoId,
            @Valid @RequestBody ActivityService.ActivityRequest request,
            @AuthenticationPrincipal User user) {
        return activityService.create(talhaoId, request, user);
    }

    @PutMapping("/{atividadeId}")
    public ActivityService.ActivityResponse update(
            @PathVariable UUID talhaoId,
            @PathVariable UUID atividadeId,
            @Valid @RequestBody ActivityService.ActivityRequest request,
            @AuthenticationPrincipal User user) {
        return activityService.update(talhaoId, atividadeId, request, user);
    }

    @DeleteMapping("/{atividadeId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(
            @PathVariable UUID talhaoId,
            @PathVariable UUID atividadeId,
            @AuthenticationPrincipal User user) {
        activityService.delete(talhaoId, atividadeId, user);
    }

    @GetMapping
    public List<ActivityService.ActivityResponse> findByPlot(
            @PathVariable UUID talhaoId,
            @AuthenticationPrincipal User user) {
        return activityService.findByPlot(talhaoId, user);
    }
}
