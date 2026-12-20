package com.lifeos.modules.reading;

import com.lifeos.modules.reading.model.Book;
import com.lifeos.modules.reading.model.BookNote;
import com.lifeos.modules.reading.model.ReadingSession;
import com.lifeos.modules.reading.repository.BookRepository;
import com.lifeos.modules.reading.repository.ReadingSessionRepository;
import com.lifeos.modules.reading.service.ReadingService;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.domain.EntityScan;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.jpa.repository.config.EnableJpaRepositories;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ContextConfiguration;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.NoSuchElementException;

import static org.junit.jupiter.api.Assertions.*;

// Only runs against a dedicated, disposable PostgreSQL database on loopback.
@EnabledIfEnvironmentVariable(named = "LIFEOS_TEST_PG_PORT", matches = "[0-9]{4,5}")
@DataJpaTest(properties = {
    "spring.datasource.url=jdbc:postgresql://127.0.0.1:${LIFEOS_TEST_PG_PORT}/lifeos_reading_test",
    "spring.datasource.username=reading_test",
    "spring.datasource.password=${LIFEOS_TEST_PG_PASSWORD}",
    "spring.jpa.hibernate.ddl-auto=update",
    "spring.flyway.enabled=false",
    "spring.sql.init.mode=never",
    "google.books.api.key=test"
})
@ContextConfiguration(classes = ReadingRemovalTest.Config.class)
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Transactional(propagation = Propagation.NOT_SUPPORTED)
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class ReadingRemovalTest {
    @Configuration
    @EntityScan(basePackageClasses = Book.class)
    @EnableJpaRepositories(basePackageClasses = BookRepository.class)
    static class Config {
        @Bean
        ReadingService readingService(BookRepository books, ReadingSessionRepository sessions) {
            return new ReadingService(books, null, null, null, null, sessions, null, null);
        }
    }

    @Autowired ReadingService service;
    @Autowired BookRepository books;
    @Autowired JdbcTemplate jdbc;

    @Test
    @Order(1)
    void removesOnlyOwnedBookIncludingItsSessionsNotesAndGenres() {
        verifyRemoval(false);
    }

    @Test
    @Order(2)
    void removesBookWithAnOldGenreLinkInTheReadingSchema() {
        verifyRemoval(true);
    }

    @Test
    void correctsProgressWithoutCountingPagesTwice() {
        String id = books.saveAndFlush(Book.builder().userId("reader").title("Livro")
                .status("READING").readPages(72).totalPages(500).build()).getId();
        service.updateProgress("reader", id, 180, 500);
        service.updateProgress("reader", id, 190, 500);
        service.updateProgress("reader", id, 120, 500);
        assertEquals(48, logged(id));
        service.updateProgress("reader", id, 226, 500);
        service.updateProgress("reader", id, 226, 500);
        assertThrows(IllegalArgumentException.class, () -> service.updateProgress("reader", id, 510, 500));
        assertEquals(154, logged(id));
        assertEquals(226, books.findById(id).orElseThrow().getReadPages());
    }

    private int logged(String id) {
        return jdbc.queryForObject("select sum(pages_read) from reading.reading_sessions where book_id = ?", Integer.class, id);
    }

    private void verifyRemoval(boolean legacy) {
        Book book = Book.builder().userId("reader").title("Marvel Must Have. Secret Wars. Guerras secretas")
                .status("READ").genres(new ArrayList<>(List.of("HQ"))).build();
        book.setNotes(new ArrayList<>(List.of(BookNote.builder().book(book).userId("reader").note("Nota").build())));
        book.setSessions(new ArrayList<>(List.of(ReadingSession.builder().book(book).userId("reader").pagesRead(12).build())));
        String id = books.saveAndFlush(book).getId();
        if (legacy) {
            jdbc.execute("create table if not exists reading.book_genres (book_id varchar(255) references reading.books(id), genre varchar(255))");
            jdbc.update("insert into reading.book_genres (book_id, genre) values (?, ?)", id, "HQ");
            jdbc.update("delete from public.book_genres where book_id = ?", id);
        }
        assertThrows(NoSuchElementException.class, () -> service.removeBookFromLibrary("other", id));
        assertThrows(NoSuchElementException.class, () -> service.removeBookFromLibrary(null, id));
        assertTrue(books.existsById(id));
        assertChildren(id, 1, legacy);
        service.removeBookFromLibrary("reader", id);
        assertFalse(books.existsById(id));
        assertChildren(id, 0, legacy);
    }

    private void assertChildren(String id, int expected, boolean legacy) {
        for (String table : List.of("reading.book_notes", "reading.reading_sessions", legacy ? "reading.book_genres" : "public.book_genres")) {
            assertEquals(expected, jdbc.queryForObject("select count(*) from " + table + " where book_id = ?", Integer.class, id));
        }
    }
}
