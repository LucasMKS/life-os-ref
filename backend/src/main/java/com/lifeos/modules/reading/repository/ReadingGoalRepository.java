package com.lifeos.modules.reading.repository;

import com.lifeos.modules.reading.model.ReadingGoal;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface ReadingGoalRepository extends JpaRepository<ReadingGoal, String> {
    Optional<ReadingGoal> findByUserIdAndTargetYear(String userId, int targetYear);
}
