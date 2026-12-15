package com.mysticarsenal.item;

import com.google.common.collect.ImmutableMultimap;
import com.google.common.collect.Multimap;
import com.mysticarsenal.awaken.Awakening;
import com.mysticarsenal.awaken.MysticWeapon;
import com.mysticarsenal.boss.BossUtil;
import net.minecraft.ChatFormatting;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.util.Mth;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResultHolder;
import net.minecraft.world.effect.MobEffectInstance;
import net.minecraft.world.effect.MobEffects;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.entity.ai.attributes.Attribute;
import net.minecraft.world.entity.ai.attributes.AttributeModifier;
import net.minecraft.world.entity.ai.attributes.Attributes;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.entity.projectile.EvokerFangs;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.TooltipFlag;
import net.minecraft.world.level.Level;

import javax.annotation.Nullable;
import java.util.List;

/**
 * Truong Mau Than (boss Moc Than): chuot phai cho re cay troi len thanh hang;
 * Shift + chuot phai: no hoa sinh menh, hoi mau cho ban va dong doi.
 */
public class GaiaStaffItem extends Item implements MysticWeapon {
    private final Multimap<Attribute, AttributeModifier> modifiers;

    public GaiaStaffItem(Properties props) {
        super(props);
        this.modifiers = ImmutableMultimap.<Attribute, AttributeModifier>builder()
                .put(Attributes.ATTACK_DAMAGE, new AttributeModifier(BASE_ATTACK_DAMAGE_UUID, "Staff damage", 11.0, AttributeModifier.Operation.ADDITION))
                .put(Attributes.ATTACK_SPEED, new AttributeModifier(BASE_ATTACK_SPEED_UUID, "Staff speed", -2.4, AttributeModifier.Operation.ADDITION))
                .build();
    }

    @Override
    @SuppressWarnings("deprecation")
    public Multimap<Attribute, AttributeModifier> getDefaultAttributeModifiers(EquipmentSlot slot) {
        return slot == EquipmentSlot.MAINHAND ? this.modifiers : super.getDefaultAttributeModifiers(slot);
    }

    @Override
    public void inventoryTick(ItemStack stack, Level level, Entity entity, int slot, boolean selected) {
        if (!level.isClientSide && selected && entity instanceof Player p && p.tickCount % 60 == 0) {
            p.heal(1.0F);
        }
    }

    @Override
    public InteractionResultHolder<ItemStack> use(Level level, Player player, InteractionHand hand) {
        ItemStack stack = player.getItemInHand(hand);
        if (level instanceof ServerLevel server) {
            if (player.isShiftKeyDown()) {
                bloom(server, player);
                player.getCooldowns().addCooldown(this, Awakening.cd(stack, 400));
            } else {
                roots(server, player);
                player.getCooldowns().addCooldown(this, Awakening.cd(stack, 35));
            }
            stack.hurtAndBreak(2, player, p -> p.broadcastBreakEvent(hand));
        }
        player.swing(hand);
        return InteractionResultHolder.sidedSuccess(stack, level.isClientSide);
    }

    private void roots(ServerLevel level, Player player) {
        float yaw = (float) Math.toRadians(player.getYRot() + 90);
        double minY = player.getY() - 4, maxY = player.getY() + 2;
        for (int i = 0; i < 20; i++) {
            double d = 1.5 + i * 1.2;
            double x = player.getX() + Mth.cos(yaw) * d, z = player.getZ() + Mth.sin(yaw) * d;
            spawnFang(level, player, x, z, minY, maxY, yaw, i);
            if (i % 4 == 2) {
                for (int side = -1; side <= 1; side += 2) {
                    double sx = x + Mth.cos(yaw + Mth.HALF_PI) * 1.3 * side, sz = z + Mth.sin(yaw + Mth.HALF_PI) * 1.3 * side;
                    spawnFang(level, player, sx, sz, minY, maxY, yaw, i + 1);
                }
            }
        }
        level.playSound(null, player.getX(), player.getY(), player.getZ(), SoundEvents.EVOKER_CAST_SPELL, SoundSource.PLAYERS, 1.0F, 1.2F);
        level.playSound(null, player.getX(), player.getY(), player.getZ(), SoundEvents.ROOTED_DIRT_BREAK, SoundSource.PLAYERS, 1.5F, 0.6F);
    }

    private static void spawnFang(ServerLevel level, Player owner, double x, double z, double minY, double maxY, float yaw, int delay) {
        double y = BossUtil.groundY(level, x, z, minY, maxY);
        if (!Double.isNaN(y)) {
            level.addFreshEntity(new EvokerFangs(level, x, y, z, yaw, delay, owner));
            level.sendParticles(ParticleTypes.HAPPY_VILLAGER, x, y + 0.2, z, 2, 0.2, 0.1, 0.2, 0);
        }
    }

    private void bloom(ServerLevel level, Player player) {
        for (Player p : level.getEntitiesOfClass(Player.class, player.getBoundingBox().inflate(8), Player::isAlive)) {
            p.heal(p == player ? 10.0F : 6.0F);
            p.addEffect(new MobEffectInstance(MobEffects.REGENERATION, 200, 1));
            p.addEffect(new MobEffectInstance(MobEffects.ABSORPTION, 400, 1));
            level.sendParticles(ParticleTypes.HEART, p.getX(), p.getY(1.2), p.getZ(), 6, 0.4, 0.3, 0.4, 0);
        }
        for (int i = 0; i < 40; i++) {
            double a = Math.PI * 2 * i / 40;
            level.sendParticles(ParticleTypes.SPORE_BLOSSOM_AIR, player.getX() + Math.cos(a) * 3, player.getY() + 0.3, player.getZ() + Math.sin(a) * 3, 2, 0.2, 0.3, 0.2, 0);
            level.sendParticles(ParticleTypes.HAPPY_VILLAGER, player.getX() + Math.cos(a) * 2, player.getY() + 0.5, player.getZ() + Math.sin(a) * 2, 1, 0.2, 0.5, 0.2, 0);
        }
        level.playSound(null, player.getX(), player.getY(), player.getZ(), SoundEvents.FLOWERING_AZALEA_PLACE, SoundSource.PLAYERS, 2.0F, 0.8F);
        level.playSound(null, player.getX(), player.getY(), player.getZ(), SoundEvents.PLAYER_LEVELUP, SoundSource.PLAYERS, 0.6F, 1.8F);
    }

    @Override
    public boolean isFoil(ItemStack stack) {
        return Awakening.isAwakened(stack) || super.isFoil(stack);
    }

    @Override
    public void appendHoverText(ItemStack stack, @Nullable Level level, List<Component> tooltip, TooltipFlag flag) {
        tooltip.add(Component.translatable("item.mysticarsenal.gaia_staff.desc1").withStyle(ChatFormatting.GREEN));
        tooltip.add(Component.translatable("item.mysticarsenal.gaia_staff.desc2").withStyle(ChatFormatting.GRAY));
        tooltip.add(Component.translatable("tooltip.mysticarsenal.boss_weapon").withStyle(ChatFormatting.DARK_RED));
    }

    @Override
    public void awakenedSkill(net.minecraft.server.level.ServerPlayer player, ItemStack stack) {
        // Rung Than: ba vong re cay troi len quanh ban, troi chan moi ke dich
        net.minecraft.server.level.ServerLevel level = player.serverLevel();
        double minY = player.getY() - 4, maxY = player.getY() + 2;
        int ring = 0;
        for (double r = 2.5; r <= 8.5; r += 2.0, ring++) {
            int pts = (int) (r * 4);
            for (int i = 0; i < pts; i++) {
                float a = (float) (Math.PI * 2 * i / pts);
                spawnFang(level, player, player.getX() + net.minecraft.util.Mth.cos(a) * r, player.getZ() + net.minecraft.util.Mth.sin(a) * r, minY, maxY, a, ring * 4);
            }
        }
        for (net.minecraft.world.entity.LivingEntity e : com.mysticarsenal.awaken.Skills.enemies(player, 10)) {
            e.addEffect(new net.minecraft.world.effect.MobEffectInstance(net.minecraft.world.effect.MobEffects.MOVEMENT_SLOWDOWN, 80, 4));
            e.addEffect(new net.minecraft.world.effect.MobEffectInstance(net.minecraft.world.effect.MobEffects.POISON, 100, 1));
        }
        player.heal(6.0F);
        level.playSound(null, player.blockPosition(), net.minecraft.sounds.SoundEvents.EVOKER_CAST_SPELL, net.minecraft.sounds.SoundSource.PLAYERS, 1.5F, 0.7F);
    }

    @Override
    public int awakenedCooldown() {
        return 400;
    }
}
