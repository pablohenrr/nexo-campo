package com.nexocampo.modules.activity;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.nexocampo.modules.farm.Plot;
import com.nexocampo.modules.farm.PlotRepository;
import com.nexocampo.modules.identity.User;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class ActivityServiceEditTest {

    private final ActivityRepository activities = mock(ActivityRepository.class);
    private final ActivityService service = new ActivityService(activities, mock(PlotRepository.class));
    private final User owner = mock(User.class);
    private final UUID ownerId = UUID.randomUUID();
    private final UUID plotId = UUID.randomUUID();
    private final UUID activityId = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        when(owner.getId()).thenReturn(ownerId);
        when(activities.save(any(Activity.class))).thenAnswer(invocation -> invocation.getArgument(0));
    }

    @Test
    void ownerEditsTheActivity() {
        Activity activity = activity();
        when(activities.findByIdAndPlotIdAndPlotFarmOwnerId(activityId, plotId, ownerId)).thenReturn(Optional.of(activity));

        ActivityService.ActivityResponse response = service.update(plotId, activityId, new ActivityService.ActivityRequest(
                "COLHEITA", "Colheita do milho", LocalDate.of(2026, 11, 20), new BigDecimal("2500.00"), "Colhedora"), owner);

        assertThat(response.tipo()).isEqualTo("COLHEITA");
        assertThat(response.custo()).isEqualByComparingTo("2500");
        assertThat(response.dataAtividade()).isEqualTo(LocalDate.of(2026, 11, 20));
    }

    @Test
    void ownerDeletesTheActivity() {
        Activity activity = activity();
        when(activities.findByIdAndPlotIdAndPlotFarmOwnerId(activityId, plotId, ownerId)).thenReturn(Optional.of(activity));

        service.delete(plotId, activityId, owner);

        verify(activities).delete(activity);
    }

    @Test
    void activityFromAnotherAccountIsNotFound() {
        when(activities.findByIdAndPlotIdAndPlotFarmOwnerId(activityId, plotId, ownerId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.delete(plotId, activityId, owner)).hasMessage("Atividade não encontrada");
        verify(activities, never()).delete(any(Activity.class));
    }

    private Activity activity() {
        Plot plot = mock(Plot.class);
        when(plot.getId()).thenReturn(plotId);
        Activity activity = new Activity();
        activity.setPlot(plot);
        activity.setResponsible(owner);
        activity.setType("PLANTIO");
        activity.setActivityDate(LocalDate.of(2026, 11, 1));
        return activity;
    }
}
