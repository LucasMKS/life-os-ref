package com.lifeos.modules.reading.repository;

import com.lifeos.modules.reading.model.Book;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface BookRepository extends JpaRepository<Book, String> {
    java.util.Optional<Book> findByIdAndUserId(String id, String userId);

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("select b from Book b where b.id = :id and b.userId = :userId")
    java.util.Optional<Book> findForProgress(@Param("id") String id, @Param("userId") String userId);

    // Older installations can have a second collection table outside Hibernate's search path.
    @Query(value = "SELECT to_regclass('reading.book_genres') IS NOT NULL " +
            "AND to_regclass('reading.book_genres') IS DISTINCT FROM to_regclass('book_genres')",
            nativeQuery = true)
    boolean hasLegacyGenreTable();

    @Modifying
    @Query(value = "DELETE FROM reading.book_genres WHERE book_id = :bookId", nativeQuery = true)
    void removeLegacyGenres(@Param("bookId") String bookId);

    List<Book> findAllByUserIdOrderByStartedAtDesc(String userId);

    List<Book> findByStatusAndUpdatedAtBefore(String status, LocalDateTime date);

    long countByUserIdAndStatus(String userId, String status);

    @Query("SELECT COALESCE(SUM(b.readPages), 0) FROM Book b WHERE b.userId = :userId")
    long sumReadPagesByUserId(@Param("userId") String userId);

    @Query("SELECT AVG(b.rating) FROM Book b WHERE b.userId = :userId AND b.status = 'READ' AND b.rating IS NOT NULL")
    Double averageRatingOfFinishedBooks(@Param("userId") String userId);

    @Modifying
    @Query("UPDATE Book b SET b.startedAt = NULL WHERE b.status = 'WANT_TO_READ' AND b.startedAt IS NOT NULL")
    int resetStartedAtForQueuedBooks();
}
