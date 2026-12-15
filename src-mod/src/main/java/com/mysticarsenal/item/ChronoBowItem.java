package com.mysticarsenal.item;

import com.mysticarsenal.awaken.Awakening;
import com.mysticarsenal.awaken.MysticWeapon;
import net.minecraft.ChatFormatting;
import net.minecraft.network.chat.Component;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResultHolder;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.entity.projectile.AbstractArrow;
import net.minecraft.world.item.BowItem;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.entity.projectile.ProjectileUtil;
import net.minecraft.world.item.TooltipFlag;
import net.minecraft.world.level.ClipContext;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.EntityHitResult;
import net.minecraft.world.phys.Vec3;
import net.minecraft.world.level.Level;
import com.mysticarsenal.entity.ChronoArrowEntity;

import javax.annotation.Nullable;
import java.util.List;

/**
 * Cung Thoi Gian: mui ten bay mot doan roi dung yen giua khong trung.
 * Ngoi (Shift) + chuot phai de tha tat ca cung luc.
 */
public class ChronoBowItem extends BowItem implements MysticWeapon {
    public static final int MAX_FROZEN = 10;

    public ChronoBowItem(Properties props) {
        super(props);
    }

    @Override
    public InteractionResultHolder<ItemStack> use(Level level, Player player, InteractionHand hand) {
        ItemStack stack = player.getItemInHand(hand);
        if (player.isShiftKeyDown()) {
            List<ChronoArrowEntity> frozen = ChronoArrowEntity.findFrozen(player);
            if (!frozen.isEmpty()) {
                if (!level.isClientSide) {
                    Vec3 target = aimPoint(level, player);
                    for (ChronoArrowEntity arrow : frozen) arrow.release(target);
                    player.getCooldowns().addCooldown(this, Awakening.cd(stack, 10));
                }
                player.swing(hand);
                return InteractionResultHolder.sidedSuccess(stack, level.isClientSide);
            }
        }
        return super.use(level, player, hand);
    }

    /** Diem nguoi choi dang nham toi (khoi hoac sinh vat), toi da 64 block. */
    private static Vec3 aimPoint(Level level, Player player) {
        Vec3 eye = player.getEyePosition();
        Vec3 look = player.getViewVector(1.0F);
        Vec3 end = eye.add(look.scale(64));
        BlockHitResult block = level.clip(new ClipContext(eye, end, ClipContext.Block.COLLIDER, ClipContext.Fluid.NONE, player));
        Vec3 hit = block.getLocation();
        EntityHitResult entity = ProjectileUtil.getEntityHitResult(level, player, eye, hit,
                player.getBoundingBox().expandTowards(look.scale(64)).inflate(1.0),
                e -> !e.isSpectator() && e.isPickable() && !(e instanceof ChronoArrowEntity));
        if (entity != null) {
            hit = entity.getEntity().getBoundingBox().getCenter();
        }
        return hit;
    }

    @Override
    public AbstractArrow customArrow(AbstractArrow original) {
        if (!(original.getOwner() instanceof LivingEntity shooter)) return original;
        ChronoArrowEntity arrow = new ChronoArrowEntity(original.level(), shooter);
        arrow.setBaseDamage(original.getBaseDamage());
        if (shooter instanceof Player p && ChronoArrowEntity.findFrozen(p).size() >= MAX_FROZEN) {
            arrow.setFreezeDelay(-1); // qua nhieu mui ten dang treo: ban thang
        }
        original.discard();
        return arrow;
    }

    @Override
    public boolean isValidRepairItem(ItemStack stack, ItemStack repair) {
        return repair.is(Items.AMETHYST_SHARD);
    }

    @Override
    public void appendHoverText(ItemStack stack, @Nullable Level level, List<Component> tooltip, TooltipFlag flag) {
        tooltip.add(Component.translatable("item.mysticarsenal.chrono_bow.desc1").withStyle(ChatFormatting.GOLD));
        tooltip.add(Component.translatable("item.mysticarsenal.chrono_bow.desc2").withStyle(ChatFormatting.GRAY));
        tooltip.add(Component.translatable("item.mysticarsenal.chrono_bow.desc3").withStyle(ChatFormatting.GRAY));
    }

    @Override
    public boolean isFoil(ItemStack stack) {
        return Awakening.isAwakened(stack) || super.isFoil(stack);
    }

    @Override
    public boolean primarySkill(net.minecraft.server.level.ServerPlayer player, ItemStack stack) {
        List<ChronoArrowEntity> frozen = ChronoArrowEntity.findFrozen(player);
        if (frozen.isEmpty() || player.getCooldowns().isOnCooldown(this)) return false;
        Vec3 target = aimPoint(player.level(), player);
        for (ChronoArrowEntity arrow : frozen) arrow.release(target);
        player.getCooldowns().addCooldown(this, Awakening.cd(stack, 10));
        return true;
    }

    @Override
    public void awakenedSkill(net.minecraft.server.level.ServerPlayer player, ItemStack stack) {
        // Ngung Dong Thoi Gian: moi ke dich trong 16 block dung yen 5 giay
        net.minecraft.server.level.ServerLevel level = player.serverLevel();
        for (net.minecraft.world.entity.LivingEntity e : com.mysticarsenal.awaken.Skills.enemies(player, 16)) {
            e.addEffect(new net.minecraft.world.effect.MobEffectInstance(net.minecraft.world.effect.MobEffects.MOVEMENT_SLOWDOWN, 100, 127, false, false));
            e.addEffect(new net.minecraft.world.effect.MobEffectInstance(net.minecraft.world.effect.MobEffects.WEAKNESS, 100, 127, false, false));
            e.addEffect(new net.minecraft.world.effect.MobEffectInstance(net.minecraft.world.effect.MobEffects.GLOWING, 100, 0, false, false));
            e.setDeltaMovement(net.minecraft.world.phys.Vec3.ZERO);
            e.hurtMarked = true;
            level.sendParticles(net.minecraft.core.particles.ParticleTypes.END_ROD, e.getX(), e.getY(1.0), e.getZ(), 12, 0.4, 0.6, 0.4, 0.0);
        }
        for (int i = 0; i < 60; i++) {
            double a = Math.PI * 2 * i / 60;
            level.sendParticles(net.minecraft.core.particles.ParticleTypes.END_ROD, player.getX() + Math.cos(a) * 6, player.getY() + 0.2, player.getZ() + Math.sin(a) * 6, 1, 0, 0.05, 0, 0.0);
        }
        level.playSound(null, player.blockPosition(), net.minecraft.sounds.SoundEvents.BELL_RESONATE, net.minecraft.sounds.SoundSource.PLAYERS, 2.0F, 0.6F);
    }

    @Override
    public int awakenedCooldown() {
        return 600;
    }
}
