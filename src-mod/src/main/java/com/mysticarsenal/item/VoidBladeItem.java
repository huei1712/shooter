package com.mysticarsenal.item;

import com.mysticarsenal.awaken.Awakening;
import com.mysticarsenal.awaken.MysticWeapon;
import com.mysticarsenal.entity.BlackHoleEntity;
import net.minecraft.ChatFormatting;
import net.minecraft.network.chat.Component;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResultHolder;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.SwordItem;
import net.minecraft.world.item.Tier;
import net.minecraft.world.item.TooltipFlag;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.Vec3;

import javax.annotation.Nullable;
import java.util.List;

/** Kiem Hu Khong: chuot phai tao ho den o cho dang nham, hut quai vao roi no tung. */
public class VoidBladeItem extends SwordItem implements MysticWeapon {
    public static final int COOLDOWN = 200;

    public VoidBladeItem(Tier tier, int damage, float speed, Properties props) {
        super(tier, damage, speed, props);
    }

    @Override
    public InteractionResultHolder<ItemStack> use(Level level, Player player, InteractionHand hand) {
        ItemStack stack = player.getItemInHand(hand);
        if (!level.isClientSide) {
            Vec3 at = AimUtil.aimPoint(level, player, 28).add(0, 1.5, 0);
            level.addFreshEntity(new BlackHoleEntity(level, player, at));
            level.playSound(null, at.x, at.y, at.z, SoundEvents.END_PORTAL_SPAWN, SoundSource.PLAYERS, 0.6F, 1.6F);
            level.playSound(null, player.getX(), player.getY(), player.getZ(), SoundEvents.ENDERMAN_TELEPORT, SoundSource.PLAYERS, 1.0F, 0.5F);
            stack.hurtAndBreak(3, player, p -> p.broadcastBreakEvent(hand));
        }
        player.getCooldowns().addCooldown(this, Awakening.cd(stack, COOLDOWN));
        player.swing(hand);
        return InteractionResultHolder.sidedSuccess(stack, level.isClientSide);
    }

    @Override
    public void appendHoverText(ItemStack stack, @Nullable Level level, List<Component> tooltip, TooltipFlag flag) {
        tooltip.add(Component.translatable("item.mysticarsenal.void_blade.desc1").withStyle(ChatFormatting.DARK_PURPLE));
        tooltip.add(Component.translatable("item.mysticarsenal.void_blade.desc2").withStyle(ChatFormatting.GRAY));
    }

    @Override
    public boolean isFoil(ItemStack stack) {
        return Awakening.isAwakened(stack) || super.isFoil(stack);
    }

    @Override
    public void awakenedSkill(net.minecraft.server.level.ServerPlayer player, ItemStack stack) {
        // Hu Vo Tram: xe khong gian lao toi 12 block, chem moi ke dich tren duong
        net.minecraft.server.level.ServerLevel level = player.serverLevel();
        net.minecraft.world.phys.Vec3 start = player.position();
        net.minecraft.world.phys.Vec3 look = player.getLookAngle();
        net.minecraft.world.phys.BlockHitResult hit = level.clip(new net.minecraft.world.level.ClipContext(player.getEyePosition(),
                player.getEyePosition().add(look.scale(12)), net.minecraft.world.level.ClipContext.Block.COLLIDER,
                net.minecraft.world.level.ClipContext.Fluid.NONE, player));
        net.minecraft.world.phys.Vec3 end = hit.getLocation().subtract(look.scale(0.8)).subtract(0, player.getEyeHeight(), 0);
        for (net.minecraft.world.entity.LivingEntity e : com.mysticarsenal.awaken.Skills.enemies(player, 14)) {
            net.minecraft.world.phys.Vec3 p = e.position().add(0, e.getBbHeight() / 2, 0);
            net.minecraft.world.phys.Vec3 seg = end.subtract(start);
            double f = Math.max(0, Math.min(1, p.subtract(start).dot(seg) / Math.max(seg.lengthSqr(), 1.0E-4)));
            if (start.add(seg.scale(f)).distanceTo(p) < 2.2) {
                e.invulnerableTime = 0;
                e.hurt(player.damageSources().playerAttack(player), 28.0F);
                level.sendParticles(net.minecraft.core.particles.ParticleTypes.SWEEP_ATTACK, p.x, p.y, p.z, 1, 0, 0, 0, 0);
            }
        }
        for (int i = 0; i <= 20; i++) {
            net.minecraft.world.phys.Vec3 p = start.add(end.subtract(start).scale(i / 20.0)).add(0, 1, 0);
            level.sendParticles(net.minecraft.core.particles.ParticleTypes.REVERSE_PORTAL, p.x, p.y, p.z, 6, 0.2, 0.4, 0.2, 0.02);
        }
        player.teleportTo(end.x, end.y, end.z);
        player.resetFallDistance();
        level.playSound(null, player.blockPosition(), net.minecraft.sounds.SoundEvents.ENDERMAN_TELEPORT, net.minecraft.sounds.SoundSource.PLAYERS, 1.5F, 0.6F);
    }

    @Override
    public int awakenedCooldown() {
        return 300;
    }
}
