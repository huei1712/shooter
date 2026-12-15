package com.mysticarsenal.awaken;

import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.item.ItemStack;

/**
 * Vu khi cua mod co 3 chieu rieng:
 * chuot phai (trong chinh lop vat pham), phim G (gSkill) va phim R khi da Thuc Tinh (awakenedSkill).
 */
public interface MysticWeapon {

    /** Phim G. Tra ve true neu chieu da duoc dung (de tinh hoi chieu). */
    boolean gSkill(ServerPlayer player, ItemStack stack);

    /** Hoi chieu phim G (tick). */
    int gCooldown();

    /** Phim R: chieu thuc tinh. */
    void awakenedSkill(ServerPlayer player, ItemStack stack);

    /** Hoi chieu phim R (tick). */
    int awakenedCooldown();
}
