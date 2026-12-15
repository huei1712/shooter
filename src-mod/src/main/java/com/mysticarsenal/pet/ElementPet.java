package com.mysticarsenal.pet;

import javax.annotation.Nullable;
import java.util.UUID;

/** Thu cung nguyen to: di theo chu, danh ke chu dang danh hoac ke danh chu. */
public interface ElementPet {
    @Nullable
    UUID getOwnerId();

    void setOwnerId(@Nullable UUID id);
}
