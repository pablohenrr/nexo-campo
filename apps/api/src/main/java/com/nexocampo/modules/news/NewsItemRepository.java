package com.nexocampo.modules.news;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NewsItemRepository extends JpaRepository<NewsItem, UUID> {

    boolean existsByUrl(String url);

    List<NewsItem> findByPublicadoEmGreaterThanEqualOrderByPublicadoEmDesc(OffsetDateTime cutoff);

    long deleteByPublicadoEmBefore(OffsetDateTime cutoff);
}
