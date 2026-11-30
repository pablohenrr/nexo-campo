package com.nexocampo.modules.farm;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.nexocampo.modules.identity.User;
import java.math.BigDecimal;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class PlotServiceEditTest {

    private static final String SQUARE = "POLYGON((-51.161 -23.309, -51.159 -23.309, -51.159 -23.311, -51.161 -23.311, -51.161 -23.309))";

    private final PlotRepository plots = mock(PlotRepository.class);
    private final PlotService service = new PlotService(plots, mock(FarmRepository.class));
    private final User owner = mock(User.class);
    private final UUID ownerId = UUID.randomUUID();
    private final UUID farmId = UUID.randomUUID();
    private final UUID plotId = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        when(owner.getId()).thenReturn(ownerId);
        when(plots.save(any(Plot.class))).thenAnswer(invocation -> invocation.getArgument(0));
    }

    @Test
    void ownerRenamesAndRedrawsThePlot() {
        Plot plot = plot();
        when(plots.findByIdAndFarmIdAndFarmOwnerId(plotId, farmId, ownerId)).thenReturn(Optional.of(plot));

        PlotService.PlotResponse response = service.update(farmId, plotId,
                new PlotService.PlotRequest("Talhão da baixada", "Milho", new BigDecimal("8.5"), null, SQUARE), owner);

        assertThat(response.nome()).isEqualTo("Talhão da baixada");
        assertThat(response.cultura()).isEqualTo("Milho");
        assertThat(response.situacao()).isEqualTo(PlotStatus.ATIVO);
        assertThat(response.limiteWkt()).startsWith("POLYGON");
    }

    @Test
    void invalidOutlineChangesNothing() {
        Plot plot = plot();
        when(plots.findByIdAndFarmIdAndFarmOwnerId(plotId, farmId, ownerId)).thenReturn(Optional.of(plot));

        assertThatThrownBy(() -> service.update(farmId, plotId,
                new PlotService.PlotRequest("Novo nome", null, null, null, "POLYGON EMPTY"), owner))
                .isInstanceOf(IllegalArgumentException.class);
        assertThat(plot.getName()).isEqualTo("Talhão 01");
        verify(plots, never()).save(any());
    }

    @Test
    void plotFromAnotherAccountIsNotFound() {
        when(plots.findByIdAndFarmIdAndFarmOwnerId(plotId, farmId, ownerId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.delete(farmId, plotId, owner)).hasMessage("Talhão não encontrado");
        verify(plots, never()).delete(any(Plot.class));
    }

    @Test
    void ownerDeletesThePlot() {
        Plot plot = plot();
        when(plots.findByIdAndFarmIdAndFarmOwnerId(plotId, farmId, ownerId)).thenReturn(Optional.of(plot));

        service.delete(farmId, plotId, owner);

        verify(plots).delete(plot);
    }

    private Plot plot() {
        Farm farm = mock(Farm.class);
        when(farm.getId()).thenReturn(farmId);
        Plot plot = new Plot();
        plot.setFarm(farm);
        plot.setName("Talhão 01");
        plot.setStatus(PlotStatus.ATIVO);
        return plot;
    }
}
