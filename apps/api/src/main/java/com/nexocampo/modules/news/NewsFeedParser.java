package com.nexocampo.modules.news;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.time.DateTimeException;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import javax.xml.XMLConstants;
import javax.xml.parsers.DocumentBuilderFactory;
import org.springframework.web.util.HtmlUtils;
import org.w3c.dom.Element;
import org.w3c.dom.Node;
import org.w3c.dom.NodeList;

final class NewsFeedParser {

    private static final int MAX_ITEMS = 40;
    private static final ZoneId ZONE = ZoneId.of("America/Sao_Paulo");
    private static final DateTimeFormatter RFC_1123 = DateTimeFormatter.RFC_1123_DATE_TIME.withLocale(Locale.US);
    private static final DateTimeFormatter OFFSET_INGLES =
            DateTimeFormatter.ofPattern("d MMM uuuu HH:mm:ss Z", Locale.US);
    private static final DateTimeFormatter DIA_HORA = DateTimeFormatter.ofPattern("dd/MM/uuuu HH:mm");
    private static final DateTimeFormatter DIA = DateTimeFormatter.ofPattern("dd/MM/uuuu");
    private static final DateTimeFormatter DIA_CURTO = DateTimeFormatter.ofPattern("dd/MM/yy");
    private static final Pattern DIA_MES = Pattern.compile("^(\\d{1,2}) ([A-Za-z]{3})(?: (\\d{4}))?$");
    private static final Pattern NAMED_ENTITY = Pattern.compile("&[A-Za-z][A-Za-z0-9]+;");
    private static final Map<String, Integer> MESES = Map.ofEntries(
            Map.entry("JAN", 1),
            Map.entry("FEV", 2),
            Map.entry("MAR", 3),
            Map.entry("ABR", 4),
            Map.entry("MAI", 5),
            Map.entry("JUN", 6),
            Map.entry("JUL", 7),
            Map.entry("AGO", 8),
            Map.entry("SET", 9),
            Map.entry("OUT", 10),
            Map.entry("NOV", 11),
            Map.entry("DEZ", 12));

    private NewsFeedParser() {}

    static List<ParsedNews> parse(String xml, NewsSource source) {
        if (xml == null || xml.isBlank() || source == null) {
            return List.of();
        }
        if (source.kind() == NewsFeedKind.LISTA) {
            return NewsListingParser.parse(xml, source, OffsetDateTime.now(ZONE));
        }
        try {
            String legivel = xmlSafe(xml);
            DocumentBuilderFactory factory = DocumentBuilderFactory.newInstance();
            factory.setNamespaceAware(true);
            factory.setFeature(XMLConstants.FEATURE_SECURE_PROCESSING, true);
            factory.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
            factory.setExpandEntityReferences(false);
            Element root = factory.newDocumentBuilder()
                    .parse(new ByteArrayInputStream(legivel.getBytes(StandardCharsets.UTF_8)))
                    .getDocumentElement();
            List<Element> entries = new ArrayList<>();
            walk(root, entries);
            List<ParsedNews> items = new ArrayList<>();
            for (Element entry : entries) {
                if (items.size() >= MAX_ITEMS) {
                    break;
                }
                ParsedNews item = toItem(entry, source);
                if (item != null) {
                    items.add(item);
                }
            }
            return List.copyOf(items);
        } catch (Exception ex) {
            return List.of();
        }
    }

    /** XML só conhece amp, lt, gt, quot e apos. O resto, como aacute, derruba o feed inteiro. */
    private static String xmlSafe(String xml) {
        String shielded = xml.replace("&amp;", "\uE000")
                .replace("&lt;", "\uE001")
                .replace("&gt;", "\uE002")
                .replace("&quot;", "\uE003")
                .replace("&apos;", "\uE004");
        Matcher matcher = NAMED_ENTITY.matcher(shielded);
        StringBuilder out = new StringBuilder();
        while (matcher.find()) {
            String decoded = HtmlUtils.htmlUnescape(matcher.group());
            String replacement = decoded.equals(matcher.group()) ? "" : decoded;
            matcher.appendReplacement(out, Matcher.quoteReplacement(replacement));
        }
        matcher.appendTail(out);
        return out.toString()
                .replace("\uE000", "&amp;")
                .replace("\uE001", "&lt;")
                .replace("\uE002", "&gt;")
                .replace("\uE003", "&quot;")
                .replace("\uE004", "&apos;");
    }

    private static void walk(Element element, List<Element> entries) {
        String name = localName(element);
        if ("item".equals(name) || "entry".equals(name)) {
            entries.add(element);
            return;
        }
        NodeList children = element.getChildNodes();
        for (int i = 0; i < children.getLength(); i++) {
            Node node = children.item(i);
            if (node instanceof Element child) {
                walk(child, entries);
            }
        }
    }

    private static ParsedNews toItem(Element entry, NewsSource source) {
        String titulo = NewsBrief.plain(childText(entry, "title"), 300);
        if (titulo.isBlank()) {
            return null;
        }
        String url = NewsFeedAddress.canonical(link(entry));
        if (!NewsFeedAddress.allowed(url, source.host()) || !NewsFeedAddress.article(url)) {
            return null;
        }
        OffsetDateTime publicadoEm = date(entry, OffsetDateTime.now(ZONE));
        if (publicadoEm == null) {
            return null;
        }
        String resumo = NewsBrief.plain(firstText(entry, "description", "summary", "content"), 500);
        return new ParsedNews(url, titulo, resumo, publicadoEm);
    }

    private static String link(Element entry) {
        String text = childText(entry, "link").strip();
        if (text.startsWith("https://") || text.startsWith("http://")) {
            return text;
        }
        String fallback = "";
        NodeList children = entry.getChildNodes();
        for (int i = 0; i < children.getLength(); i++) {
            Node node = children.item(i);
            if (!(node instanceof Element child) || !"link".equals(localName(child))) {
                continue;
            }
            String href = child.getAttribute("href").strip();
            if (href.isBlank()) {
                continue;
            }
            String rel = child.getAttribute("rel");
            if (rel.isBlank() || "alternate".equals(rel)) {
                return href;
            }
            if (fallback.isBlank()) {
                fallback = href;
            }
        }
        return fallback;
    }

    private static OffsetDateTime date(Element entry, OffsetDateTime now) {
        for (String name : List.of("pubDate", "published", "updated", "date")) {
            OffsetDateTime parsed = parseDate(childText(entry, name), now);
            if (parsed != null) {
                return parsed;
            }
        }
        return null;
    }

    static OffsetDateTime parseDate(String raw, OffsetDateTime now) {
        if (raw == null || raw.isBlank() || now == null) {
            return null;
        }
        String value = raw.strip().replaceAll("\\s+", " ");
        int comma = value.indexOf(',');
        if (comma > 0 && comma < 4) {
            value = value.substring(comma + 1).strip();
        }
        value = value.replaceAll("(\\d{1,2})h(\\d{2})", "$1:$2");
        try {
            return OffsetDateTime.parse(value);
        } catch (DateTimeParseException ignored) {
            // ISO-8601, como o Atom do YouTube
        }
        try {
            return OffsetDateTime.parse(value, RFC_1123);
        } catch (DateTimeParseException ignored) {
            // pubDate com GMT
        }
        try {
            return OffsetDateTime.parse(value, OFFSET_INGLES);
        } catch (DateTimeParseException ignored) {
            // pubDate com fuso numérico, como -0300
        }
        try {
            return LocalDateTime.parse(value, DIA_HORA).atZone(ZONE).toOffsetDateTime();
        } catch (DateTimeParseException ignored) {
            // dd/MM/yyyy HH:mm
        }
        try {
            return LocalDate.parse(value, DIA).atStartOfDay(ZONE).toOffsetDateTime();
        } catch (DateTimeParseException ignored) {
            // dd/MM/yyyy
        }
        try {
            return LocalDate.parse(value, DIA_CURTO).atStartOfDay(ZONE).toOffsetDateTime();
        } catch (DateTimeParseException ignored) {
            // dd/MM/yy, como a Embrapa
        }
        return diaMes(value, now);
    }

    private static OffsetDateTime diaMes(String value, OffsetDateTime now) {
        Matcher matcher = DIA_MES.matcher(value);
        if (!matcher.matches()) {
            return null;
        }
        Integer month = MESES.get(matcher.group(2).toUpperCase(Locale.ROOT));
        if (month == null) {
            return null;
        }
        int year = matcher.group(3) == null ? now.getYear() : Integer.parseInt(matcher.group(3));
        LocalDate date;
        try {
            date = LocalDate.of(year, month, Integer.parseInt(matcher.group(1)));
        } catch (DateTimeException ex) {
            return null;
        }
        if (matcher.group(3) == null && date.isAfter(now.toLocalDate().plusDays(1))) {
            date = date.minusYears(1);
        }
        return date.atStartOfDay(ZONE).toOffsetDateTime();
    }

    private static String firstText(Element entry, String... names) {
        for (String name : names) {
            String text = childText(entry, name);
            if (text.isBlank()) {
                text = deepText(entry, name, 0);
            }
            if (!text.isBlank()) {
                return text;
            }
        }
        return "";
    }

    private static String deepText(Element parent, String name, int depth) {
        if (depth > 3) {
            return "";
        }
        NodeList children = parent.getChildNodes();
        for (int i = 0; i < children.getLength(); i++) {
            Node node = children.item(i);
            if (!(node instanceof Element child)) {
                continue;
            }
            if (name.equals(localName(child))) {
                return child.getTextContent() == null ? "" : child.getTextContent();
            }
            String nested = deepText(child, name, depth + 1);
            if (!nested.isBlank()) {
                return nested;
            }
        }
        return "";
    }

    private static String childText(Element parent, String name) {
        NodeList children = parent.getChildNodes();
        for (int i = 0; i < children.getLength(); i++) {
            Node node = children.item(i);
            if (node instanceof Element child && name.equals(localName(child))) {
                return child.getTextContent() == null ? "" : child.getTextContent();
            }
        }
        return "";
    }

    private static String localName(Element element) {
        String name = element.getLocalName();
        return name == null ? element.getNodeName() : name;
    }
}
