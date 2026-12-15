package com.mysticarsenal.awaken;

import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.UseAnim;

/** Vu khi cua mod: co cap do, thuc tinh, chieu chinh (phim G) va chieu thuc tinh (phim R). */
public interface MysticWeapon {

    /** Phim G: dung chieu chinh khong can chuot phai. Mac dinh: giong chuot phai (vu khi tu luc thi ban luon luc toi da). */
    default boolean primarySkill(ServerPlayer player, ItemStack stack) {
        Item item = (Item) this;
        if (player.getCooldowns().isOnCooldown(item)) return false;
        UseAnim anim = item.getUseAnimation(stack);
        if (anim == UseAnim.SPEAR || anim == UseAnim.BOW) {
            item.releaseUsing(stack, player.level(), player, item.getUseDuration(stack) - 20);
        } else {
            item.use(player.level(), player, InteractionHand.MAIN_HAND);
        }
        player.swing(InteractionHand.MAIN_HAND, true);
        return true;
    }

    /** Phim R: chieu thuc tinh (chi khi vu khi da Thuc Tinh). */
    void awakenedSkill(ServerPlayer player, ItemStack stack);

    /** Hoi chieu cua chieu thuc tinh (tick). */
    int awakenedCooldown();
}
