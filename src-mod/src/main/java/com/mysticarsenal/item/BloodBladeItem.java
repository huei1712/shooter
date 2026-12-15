package com.mysticarsenal.item;

import com.mysticarsenal.awaken.Awakening;
import com.mysticarsenal.awaken.MysticWeapon;
import net.minecraft.ChatFormatting;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.SwordItem;
import net.minecraft.world.item.Tier;
import net.minecraft.world.item.TooltipFlag;
import net.minecraft.world.level.Level;

import javax.annotation.Nullable;
import java.util.List;

/**
 * Kiem Huyet Nguyen: hut 25% sat thuong gay ra thanh mau.
 * Cam tren tay 30 giay ma khong danh trung ai, kiem "doi" va hut mau chinh ban (khong giet).
 */
public class BloodBladeItem extends SwordItem implements MysticWeapon {
    public static final int HUNGER_LIMIT = 600; // tick (30 giay)
    public static final String FRENZY_TAG = "mysticarsenal_frenzy";

    public static boolean inFrenzy(net.minecraft.world.entity.player.Player p) {
        return p.getPersistentData().getLong(FRENZY_TAG) > p.level().getGameTime();
    }
    private static final String TAG = "Hunger";

    public BloodBladeItem(Tier tier, int damage, float speed, Properties props) {
        super(tier, damage, speed, props);
    }

    public static int getHunger(ItemStack stack) {
        return stack.getTag() == null ? 0 : stack.getTag().getInt(TAG);
    }

    public static boolean isHungry(ItemStack stack) {
        return getHunger(stack) >= HUNGER_LIMIT;
    }

    public static void feed(ItemStack stack) {
        if (getHunger(stack) != 0) stack.getOrCreateTag().putInt(TAG, 0);
    }

    @Override
    public void inventoryTick(ItemStack stack, Level level, Entity entity, int slot, boolean selected) {
        if (level.isClientSide || !selected || !(entity instanceof Player player)) return;
        if (player.getAbilities().instabuild || player.tickCount % 20 != 0) return;
        int hunger = Math.min(getHunger(stack) + 20, HUNGER_LIMIT + 40000);
        stack.getOrCreateTag().putInt(TAG, hunger);
        if (hunger < HUNGER_LIMIT) return;
        if (hunger == HUNGER_LIMIT) {
            player.displayClientMessage(Component.translatable("msg.mysticarsenal.hungry").withStyle(ChatFormatting.DARK_RED), true);
        }
        // Moi giay mat 1 tim (manh hon hoi mau tu nhien), nhung khong bao gio giet chet
        if (player.getHealth() > 2.0F) {
            player.hurt(player.damageSources().magic(), Math.min(2.0F, player.getHealth() - 2.0F));
            level.playSound(null, player.getX(), player.getY(), player.getZ(), SoundEvents.WARDEN_HEARTBEAT, SoundSource.PLAYERS, 1.0F, 1.2F);
            ((ServerLevel) level).sendParticles(ParticleTypes.DAMAGE_INDICATOR, player.getX(), player.getY(1.0), player.getZ(), 3, 0.3, 0.3, 0.3, 0.05);
        }
    }

    @Override
    public boolean shouldCauseReequipAnimation(ItemStack oldStack, ItemStack newStack, boolean slotChanged) {
        return slotChanged || oldStack.getItem() != newStack.getItem();
    }

    @Override
    public void appendHoverText(ItemStack stack, @Nullable Level level, List<Component> tooltip, TooltipFlag flag) {
        tooltip.add(Component.translatable("item.mysticarsenal.blood_blade.desc1").withStyle(ChatFormatting.RED));
        tooltip.add(Component.translatable("item.mysticarsenal.blood_blade.desc2").withStyle(ChatFormatting.GRAY));
        if (isHungry(stack)) {
            tooltip.add(Component.translatable("item.mysticarsenal.blood_blade.hungry").withStyle(ChatFormatting.DARK_RED, ChatFormatting.BOLD));
        }
    }

    @Override
    public boolean isFoil(ItemStack stack) {
        return Awakening.isAwakened(stack) || super.isFoil(stack);
    }

    @Override
    public boolean primarySkill(net.minecraft.server.level.ServerPlayer player, ItemStack stack) {
        return false; // vu khi bi dong
    }

    @Override
    public void awakenedSkill(net.minecraft.server.level.ServerPlayer player, ItemStack stack) {
        // Huyet Te: hien 30% mau hien tai, doi lai 10 giay sat thuong x2 va hut mau 80%
        net.minecraft.server.level.ServerLevel level = player.serverLevel();
        if (player.getHealth() > 4.0F) player.hurt(player.damageSources().magic(), player.getHealth() * 0.3F);
        player.getPersistentData().putLong(FRENZY_TAG, level.getGameTime() + 200);
        level.sendParticles(net.minecraft.core.particles.ParticleTypes.DAMAGE_INDICATOR, player.getX(), player.getY(1.0), player.getZ(), 20, 0.5, 0.8, 0.5, 0.1);
        level.sendParticles(new net.minecraft.core.particles.DustParticleOptions(new org.joml.Vector3f(0.8F, 0.0F, 0.05F), 2.0F),
                player.getX(), player.getY(1.0), player.getZ(), 60, 0.8, 1.0, 0.8, 0.0);
        level.playSound(null, player.blockPosition(), net.minecraft.sounds.SoundEvents.WARDEN_HEARTBEAT, net.minecraft.sounds.SoundSource.PLAYERS, 2.0F, 0.7F);
        level.playSound(null, player.blockPosition(), net.minecraft.sounds.SoundEvents.WITHER_SPAWN, net.minecraft.sounds.SoundSource.PLAYERS, 0.4F, 1.8F);
    }

    @Override
    public int awakenedCooldown() {
        return 500;
    }
}
