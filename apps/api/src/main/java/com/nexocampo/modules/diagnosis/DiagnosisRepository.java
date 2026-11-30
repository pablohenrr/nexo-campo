package com.nexocampo.modules.diagnosis;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DiagnosisRepository extends JpaRepository<Diagnosis, UUID> {
    List<Diagnosis> findTop100ByPlotIdOrderByCreatedAtDesc(UUID plotId);
}
