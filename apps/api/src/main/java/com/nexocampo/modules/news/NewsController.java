package com.nexocampo.modules.news;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class NewsController {

    private final NewsFeedService newsFeedService;

    public NewsController(NewsFeedService newsFeedService) {
        this.newsFeedService = newsFeedService;
    }

    @GetMapping("/api/noticias")
    public NewsDtos.Resposta list(@RequestParam(name = "janela", defaultValue = "24h") String janela) {
        NewsWindow.fromQuery(janela);
        return newsFeedService.list(janela);
    }
}
