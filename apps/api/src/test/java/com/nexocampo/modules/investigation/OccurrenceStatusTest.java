package com.nexocampo.modules.investigation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.nexocampo.modules.evidence.EvidenceRepository;
import com.nexocampo.modules.farm.Plot;
import com.nexocampo.modules.farm.PlotRepository;
import com.nexocampo.modules.identity.User;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class OccurrenceStatusTest {

    private final OccurrenceRepository occurrences = mock(OccurrenceRepository.class);
    private final OccurrenceService service =
            new OccurrenceService(occurrences, mock(PlotRepository.class), mock(EvidenceRepository.class));
    private final User owner = mock(User.class);
    private final UUID ownerId = UUID.randomUUID();
    private final UUID plotId = UUID.randomUUID();
    private final UUID occurrenceId = UUID.randomUUID();

    @Test
    void ownerResolvesAndReopensTheOccurrence() {
        Occurrence occurrence = occurrence();
        when(owner.getId()).thenReturn(ownerId);
        when(occurrences.findByIdAndPlotIdAndPlotFarmOwnerId(occurrenceId, plotId, ownerId)).thenReturn(Optional.of(occurrence));
        when(occurrences.save(any(Occurrence.class))).thenAnswer(invocation -> invocation.getArgument(0));

        assertThat(service.changeStatus(plotId, occurrenceId, OccurrenceStatus.RESOLVIDA, owner).situacao())
                .isEqualTo(OccurrenceStatus.RESOLVIDA);
        assertThat(service.changeStatus(plotId, occurrenceId, OccurrenceStatus.ABERTA, owner).situacao())
                .isEqualTo(OccurrenceStatus.ABERTA);
    }

    @Test
    void occurrenceFromAnotherAccountLooksMissing() {
        when(owner.getId()).thenReturn(ownerId);
        when(occurrences.findByIdAndPlotIdAndPlotFarmOwnerId(occurrenceId, plotId, ownerId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.changeStatus(plotId, occurrenceId, OccurrenceStatus.RESOLVIDA, owner))
                .hasMessage("Ocorrência não encontrada");
        verify(occurrences, never()).save(any());
    }

    private Occurrence occurrence() {
        Plot plot = mock(Plot.class);
        when(plot.getId()).thenReturn(plotId);
        Occurrence occurrence = new Occurrence();
        occurrence.setPlot(plot);
        occurrence.setReportedBy(owner);
        occurrence.setCategory(OccurrenceCategory.PRAGA);
        occurrence.setSeverity(OccurrenceSeverity.MEDIA);
        occurrence.setDescription("Lagarta");
        return occurrence;
    }
}
