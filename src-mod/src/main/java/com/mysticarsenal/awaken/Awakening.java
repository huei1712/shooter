package com.mysticarsenal.awaken;

import net.minecraft.ChatFormatting;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;

/**
 * He thong thuc tinh: vu khi len cap theo so quai ha guc.
 * Moi cap +4% sat thuong; cap 10 = Thuc Tinh: them +20% sat thuong, hoi chieu giam 40%, vu khi phat sang.
 */
public final class Awakening {
    public static final int MAX_LEVEL = 10;
    private static final int[] THRESHOLDS = {0, 5, 15, 30, 50, 80, 120, 170, 230, 300, 400};
    private static final String TAG = "MysticKills";

    public static boolean isWeapon(ItemStack stack) {
        return stack.getItem() instanceof MysticWeapon;
    }

    public static int kills(ItemStack stack) {
        CompoundTag tag = stack.getTag();
        return tag == null ? 0 : tag.getInt(TAG);
    }

    public static int level(ItemStack stack) {
        int k = kills(stack);
        int lvl = 0;
        for (int i = 1; i < THRESHOLDS.length; i++) if (k >= THRESHOLDS[i]) lvl = i;
        return lvl;
    }

    /** So ha guc can de len cap tiep theo (hoac -1 neu da max). */
    public static int nextThreshold(ItemStack stack) {
        int lvl = level(stack);
        return lvl >= MAX_LEVEL ? -1 : THRESHOLDS[lvl + 1];
    }

    public static boolean isAwakened(ItemStack stack) {
        return isWeapon(stack) && level(stack) >= MAX_LEVEL;
    }

    public static float damageMultiplier(ItemStack stack) {
        int lvl = level(stack);
        return 1.0F + 0.04F * lvl + (lvl >= MAX_LEVEL ? 0.2F : 0.0F);
    }

    /** Thoi gian hoi chieu sau khi tinh thuc tinh. */
    public static int cd(ItemStack stack, int base) {
        return isAwakened(stack) ? Math.max(1, base * 6 / 10) : base;
    }

    public static void addKills(Player player, ItemStack stack, int amount) {
        int before = level(stack);
        stack.getOrCreateTag().putInt(TAG, kills(stack) + amount);
        int after = level(stack);
        if (after <= before || !(player.level() instanceof ServerLevel level)) return;
        if (after >= MAX_LEVEL) {
            player.displayClientMessage(Component.translatable("msg.mysticarsenal.awakened", stack.getHoverName())
                    .withStyle(ChatFormatting.LIGHT_PURPLE, ChatFormatting.BOLD), false);
            level.playSound(null, player.getX(), player.getY(), player.getZ(), com.mysticarsenal.ModSounds.AWAKEN.get(), SoundSource.PLAYERS, 1.0F, 1.0F);
            level.playSound(null, player.getX(), player.getY(), player.getZ(), SoundEvents.BEACON_POWER_SELECT, SoundSource.PLAYERS, 1.0F, 1.4F);
            level.sendParticles(ParticleTypes.TOTEM_OF_UNDYING, player.getX(), player.getY(1.0), player.getZ(), 80, 0.6, 1.0, 0.6, 0.4);
            level.sendParticles(ParticleTypes.END_ROD, player.getX(), player.getY(1.0), player.getZ(), 40, 0.4, 1.0, 0.4, 0.15);
        } else {
            player.displayClientMessage(Component.translatable("msg.mysticarsenal.level_up", stack.getHoverName(), after)
                    .withStyle(ChatFormatting.YELLOW), true);
            level.playSound(null, player.getX(), player.getY(), player.getZ(), SoundEvents.PLAYER_LEVELUP, SoundSource.PLAYERS, 0.8F, 1.2F);
            level.sendParticles(ParticleTypes.HAPPY_VILLAGER, player.getX(), player.getY(1.0), player.getZ(), 20, 0.5, 0.8, 0.5, 0.1);
        }
    }

    private Awakening() {}
}
