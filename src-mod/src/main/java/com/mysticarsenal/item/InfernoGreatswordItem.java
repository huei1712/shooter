package com.mysticarsenal.item;

import com.mysticarsenal.awaken.Awakening;
import com.mysticarsenal.awaken.MysticWeapon;
import net.minecraft.ChatFormatting;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResultHolder;
import net.minecraft.world.effect.MobEffectInstance;
import net.minecraft.world.effect.MobEffects;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.TamableAnimal;
import net.minecraft.world.entity.decoration.ArmorStand;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.SwordItem;
import net.minecraft.world.item.Tier;
import net.minecraft.world.item.TooltipFlag;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.Vec3;

import javax.annotation.Nullable;
import java.util.List;

/** Hoa Nguc Dai Kiem (boss Hoa Vuong): chem dot chay; chuot phai phun song lua hinh non; cam tren tay mien nhiem lua. */
public class InfernoGreatswordItem extends SwordItem implements MysticWeapon {
    public static final int COOLDOWN = 100;

    public InfernoGreatswordItem(Tier tier, int damage, float speed, Properties props) {
        super(tier, damage, speed, props);
    }

    @Override
    public boolean hurtEnemy(ItemStack stack, LivingEntity target, LivingEntity attacker) {
        target.setSecondsOnFire(8);
        return super.hurtEnemy(stack, target, attacker);
    }

    @Override
    public void inventoryTick(ItemStack stack, Level level, Entity entity, int slot, boolean selected) {
        if (!level.isClientSide && selected && entity instanceof Player p && p.tickCount % 20 == 0) {
            p.addEffect(new MobEffectInstance(MobEffects.FIRE_RESISTANCE, 60, 0, true, false, true));
        }
    }

    @Override
    public InteractionResultHolder<ItemStack> use(Level level, Player player, InteractionHand hand) {
        ItemStack stack = player.getItemInHand(hand);
        if (level instanceof ServerLevel server) {
            Vec3 eye = player.getEyePosition();
            Vec3 look = player.getLookAngle();
            double range = 11, cos = Math.cos(Math.toRadians(38));
            for (LivingEntity e : server.getEntitiesOfClass(LivingEntity.class, player.getBoundingBox().inflate(range),
                    e -> e != player && e.isAlive() && !(e instanceof ArmorStand) && !player.isAlliedTo(e)
                            && !(e instanceof TamableAnimal t && t.isOwnedBy(player)))) {
                Vec3 to = e.getBoundingBox().getCenter().subtract(eye);
                if (to.length() > range || to.normalize().dot(look) < cos) continue;
                e.invulnerableTime = 0;
                e.hurt(player.damageSources().playerAttack(player), 20.0F);
                e.setSecondsOnFire(10);
                e.setDeltaMovement(e.getDeltaMovement().add(look.x * 0.9, 0.35, look.z * 0.9));
                e.hurtMarked = true;
            }
            // Song lua: hat lua bay ra theo hinh non
            for (int i = 0; i < 160; i++) {
                double yaw = Math.toRadians((server.random.nextDouble() - 0.5) * 70);
                double pitch = Math.toRadians((server.random.nextDouble() - 0.5) * 40);
                Vec3 dir = look.yRot((float) yaw).xRot((float) pitch);
                Vec3 p = eye.add(look.scale(1.8)).add(0, -0.4, 0);
                double sp = 0.5 + server.random.nextDouble() * 0.6;
                server.sendParticles(i % 12 == 0 ? ParticleTypes.LAVA : ParticleTypes.FLAME, p.x, p.y, p.z, 0, dir.x, dir.y, dir.z, sp);
            }
            server.playSound(null, player.getX(), player.getY(), player.getZ(), SoundEvents.ENDER_DRAGON_SHOOT, SoundSource.PLAYERS, 1.5F, 0.7F);
            server.playSound(null, player.getX(), player.getY(), player.getZ(), SoundEvents.BLAZE_SHOOT, SoundSource.PLAYERS, 1.5F, 0.5F);
            stack.hurtAndBreak(3, player, p -> p.broadcastBreakEvent(hand));
        }
        player.getCooldowns().addCooldown(this, Awakening.cd(stack, COOLDOWN));
        player.swing(hand);
        return InteractionResultHolder.sidedSuccess(stack, level.isClientSide);
    }

    @Override
    public boolean isFoil(ItemStack stack) {
        return Awakening.isAwakened(stack) || super.isFoil(stack);
    }

    @Override
    public void appendHoverText(ItemStack stack, @Nullable Level level, List<Component> tooltip, TooltipFlag flag) {
        tooltip.add(Component.translatable("item.mysticarsenal.inferno_greatsword.desc1").withStyle(ChatFormatting.GOLD));
        tooltip.add(Component.translatable("item.mysticarsenal.inferno_greatsword.desc2").withStyle(ChatFormatting.GRAY));
        tooltip.add(Component.translatable("tooltip.mysticarsenal.boss_weapon").withStyle(ChatFormatting.DARK_RED));
    }

    @Override
    public void awakenedSkill(net.minecraft.server.level.ServerPlayer player, ItemStack stack) {
        // Phuong Hoang Tai Sinh: vong lua no quanh ban, hoi mau va mien nhiem lua
        net.minecraft.server.level.ServerLevel level = player.serverLevel();
        for (net.minecraft.world.entity.LivingEntity e : com.mysticarsenal.awaken.Skills.enemies(player, 9)) {
            e.invulnerableTime = 0;
            e.hurt(player.damageSources().playerAttack(player), 25.0F);
            e.setSecondsOnFire(10);
            net.minecraft.world.phys.Vec3 away = e.position().subtract(player.position()).multiply(1, 0, 1).normalize();
            e.setDeltaMovement(away.x * 1.4, 0.7, away.z * 1.4);
            e.hurtMarked = true;
        }
        player.addEffect(new net.minecraft.world.effect.MobEffectInstance(net.minecraft.world.effect.MobEffects.REGENERATION, 120, 2));
        player.addEffect(new net.minecraft.world.effect.MobEffectInstance(net.minecraft.world.effect.MobEffects.FIRE_RESISTANCE, 400, 0));
        for (double r = 1; r <= 9; r += 0.8) {
            int pts = (int) (r * 8);
            for (int i = 0; i < pts; i++) {
                double a = Math.PI * 2 * i / pts;
                level.sendParticles(net.minecraft.core.particles.ParticleTypes.FLAME, player.getX() + Math.cos(a) * r, player.getY() + 0.3, player.getZ() + Math.sin(a) * r, 1, 0, 0.1, 0, 0.03);
            }
        }
        level.sendParticles(net.minecraft.core.particles.ParticleTypes.LAVA, player.getX(), player.getY() + 1, player.getZ(), 40, 3, 0.5, 3, 0);
        level.playSound(null, player.blockPosition(), net.minecraft.sounds.SoundEvents.GENERIC_EXPLODE, net.minecraft.sounds.SoundSource.PLAYERS, 1.5F, 0.6F);
        level.playSound(null, player.blockPosition(), net.minecraft.sounds.SoundEvents.BLAZE_SHOOT, net.minecraft.sounds.SoundSource.PLAYERS, 1.5F, 0.4F);
    }

    @Override
    public int awakenedCooldown() {
        return 400;
    }
}
