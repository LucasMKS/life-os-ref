package com.lifeos.modules.reading.model;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(
    name = "reading_goals",
    schema = "reading",
    uniqueConstraints = @UniqueConstraint(columnNames = {"user_id", "target_year"})
)
public class ReadingGoal {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private String id;

    @Column(name = "user_id", nullable = false)
    private String userId;

    @Column(name = "target_year", nullable = false)
    private int targetYear;

    @Column(name = "target_books", nullable = false)
    private int targetBooks;

    @UpdateTimestamp
    private LocalDateTime updatedAt;
}
