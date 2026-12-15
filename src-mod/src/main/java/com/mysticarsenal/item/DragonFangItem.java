package com.mysticarsenal.item;

import com.mysticarsenal.awaken.Awakening;
import com.mysticarsenal.awaken.MysticWeapon;
import net.minecraft.ChatFormatting;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.network.chat.Component;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResultHolder;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.SwordItem;
import net.minecraft.world.item.Tier;
import net.minecraft.world.item.TooltipFlag;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.Vec3;

import javax.annotation.Nullable;
import java.util.List;

/**
 * Long Nha Dao: chem trung dot chay muc tieu. Chuot phai: luot lua ve phia truoc,
 * chem moi con quai tren duong luot (xem DashEvents).
 */
public class DragonFangItem extends SwordItem implements MysticWeapon {
    public static final String DASH_TAG = "mysticarsenal_dash";
    public static final int DASH_TICKS = 8;
    public static final int COOLDOWN = 50;

    public DragonFangItem(Tier tier, int damage, float speed, Properties props) {
        super(tier, damage, speed, props);
    }

    @Override
    public boolean hurtEnemy(ItemStack stack, LivingEntity target, LivingEntity attacker) {
        target.setSecondsOnFire(6);
        return super.hurtEnemy(stack, target, attacker);
    }

    @Override
    public InteractionResultHolder<ItemStack> use(Level level, Player player, InteractionHand hand) {
        ItemStack stack = player.getItemInHand(hand);
        Vec3 look = player.getLookAngle();
        Vec3 dir = new Vec3(look.x, Math.max(-0.25, Math.min(0.35, look.y)), look.z).normalize();
        player.setDeltaMovement(dir.scale(2.6));
        player.resetFallDistance();
        if (!level.isClientSide) {
            player.hurtMarked = true;
            CompoundTag tag = new CompoundTag();
            tag.putLong("time", level.getGameTime());
            player.getPersistentData().put(DASH_TAG, tag);
            level.playSound(null, player.getX(), player.getY(), player.getZ(), SoundEvents.ENDER_DRAGON_FLAP, SoundSource.PLAYERS, 1.2F, 1.3F);
            level.playSound(null, player.getX(), player.getY(), player.getZ(), SoundEvents.FIRECHARGE_USE, SoundSource.PLAYERS, 1.0F, 0.7F);
            stack.hurtAndBreak(2, player, p -> p.broadcastBreakEvent(hand));
        }
        player.getCooldowns().addCooldown(this, Awakening.cd(stack, COOLDOWN));
        return InteractionResultHolder.sidedSuccess(stack, level.isClientSide);
    }

    @Override
    public void appendHoverText(ItemStack stack, @Nullable Level level, List<Component> tooltip, TooltipFlag flag) {
        tooltip.add(Component.translatable("item.mysticarsenal.dragon_fang.desc1").withStyle(ChatFormatting.RED));
        tooltip.add(Component.translatable("item.mysticarsenal.dragon_fang.desc2").withStyle(ChatFormatting.GRAY));
    }

    @Override
    public boolean isFoil(ItemStack stack) {
        return Awakening.isAwakened(stack) || super.isFoil(stack);
    }

    @Override
    public void awakenedSkill(net.minecraft.server.level.ServerPlayer player, ItemStack stack) {
        // Lien Tram Long: lao lan luot toi 4 ke dich gan nhat, moi nhat chem 22 sat thuong va dot chay
        java.util.List<net.minecraft.world.entity.LivingEntity> targets = com.mysticarsenal.awaken.Skills.enemies(player, 16);
        for (int i = 0; i < Math.min(4, targets.size()); i++) {
            net.minecraft.world.entity.LivingEntity t = targets.get(i);
            com.mysticarsenal.awaken.Skills.later(i * 6, () -> {
                if (!player.isAlive() || !t.isAlive()) return;
                net.minecraft.server.level.ServerLevel level = player.serverLevel();
                net.minecraft.world.phys.Vec3 behind = t.position().add(t.position().subtract(player.position()).multiply(1, 0, 1).normalize().scale(1.2));
                level.sendParticles(net.minecraft.core.particles.ParticleTypes.FLAME, player.getX(), player.getY(1.0), player.getZ(), 20, 0.3, 0.6, 0.3, 0.05);
                player.teleportTo(behind.x, t.getY(), behind.z);
                player.resetFallDistance();
                t.invulnerableTime = 0;
                t.hurt(player.damageSources().playerAttack(player), 22.0F);
                t.setSecondsOnFire(8);
                level.sendParticles(net.minecraft.core.particles.ParticleTypes.SWEEP_ATTACK, t.getX(), t.getY(0.6), t.getZ(), 2, 0.3, 0.3, 0.3, 0);
                level.sendParticles(net.minecraft.core.particles.ParticleTypes.LAVA, t.getX(), t.getY(0.6), t.getZ(), 6, 0.3, 0.3, 0.3, 0);
                level.playSound(null, t.blockPosition(), net.minecraft.sounds.SoundEvents.PLAYER_ATTACK_STRONG, net.minecraft.sounds.SoundSource.PLAYERS, 1.2F, 0.8F);
            });
        }
        player.serverLevel().playSound(null, player.blockPosition(), net.minecraft.sounds.SoundEvents.ENDER_DRAGON_GROWL, net.minecraft.sounds.SoundSource.PLAYERS, 0.8F, 1.4F);
    }

    @Override
    public int awakenedCooldown() {
        return 400;
    }
}
