package com.nexocampo.modules.diagnosis;

import com.nexocampo.modules.farm.Plot;
import com.nexocampo.modules.identity.User;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

/** Resultado do modelo de doenças para uma foto do talhão. */
@Entity
@Table(name = "diagnostico")
public class Diagnosis {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "talhao_id", nullable = false)
    private Plot plot;

    @Column(name = "evidencia_id", nullable = false)
    private UUID evidenceId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "responsavel_id", nullable = false)
    private User requestedBy;

    @Column(name = "cultura", length = 60)
    private String crop;

    @Column(name = "doenca", length = 80)
    private String disease;

    @Enumerated(EnumType.STRING)
    @Column(name = "resultado", nullable = false, length = 30)
    private DiagnosisResult result;

    @Column(name = "confianca", precision = 4, scale = 3)
    private BigDecimal confidence;

    @Column(name = "modelo", nullable = false, length = 80)
    private String model;

    @Column(name = "simulado", nullable = false)
    private boolean simulated;

    @Column(name = "sintomas", length = 1000)
    private String symptoms;

    @Column(name = "recomendacao", length = 1000)
    private String nextStep;

    @Column(name = "criado_em", nullable = false, updatable = false)
    private OffsetDateTime createdAt;

    @PrePersist
    void onCreate() {
        createdAt = OffsetDateTime.now();
    }

    public UUID getId() { return id; }
    public Plot getPlot() { return plot; }
    public void setPlot(Plot plot) { this.plot = plot; }
    public UUID getEvidenceId() { return evidenceId; }
    public void setEvidenceId(UUID evidenceId) { this.evidenceId = evidenceId; }
    public User getRequestedBy() { return requestedBy; }
    public void setRequestedBy(User requestedBy) { this.requestedBy = requestedBy; }
    public String getCrop() { return crop; }
    public void setCrop(String crop) { this.crop = crop; }
    public String getDisease() { return disease; }
    public void setDisease(String disease) { this.disease = disease; }
    public DiagnosisResult getResult() { return result; }
    public void setResult(DiagnosisResult result) { this.result = result; }
    public BigDecimal getConfidence() { return confidence; }
    public void setConfidence(BigDecimal confidence) { this.confidence = confidence; }
    public String getModel() { return model; }
    public void setModel(String model) { this.model = model; }
    public boolean isSimulated() { return simulated; }
    public void setSimulated(boolean simulated) { this.simulated = simulated; }
    public String getSymptoms() { return symptoms; }
    public void setSymptoms(String symptoms) { this.symptoms = symptoms; }
    public String getNextStep() { return nextStep; }
    public void setNextStep(String nextStep) { this.nextStep = nextStep; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
}
