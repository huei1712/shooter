package com.mysticarsenal.item;

import com.mysticarsenal.awaken.Awakening;
import com.mysticarsenal.awaken.MysticWeapon;
import com.google.common.collect.ImmutableMultimap;
import com.google.common.collect.Multimap;
import net.minecraft.ChatFormatting;
import net.minecraft.core.BlockPos;
import net.minecraft.core.particles.BlockParticleOption;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.util.Mth;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResultHolder;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.TamableAnimal;
import net.minecraft.world.entity.ai.attributes.Attribute;
import net.minecraft.world.entity.ai.attributes.AttributeModifier;
import net.minecraft.world.entity.ai.attributes.Attributes;
import net.minecraft.world.entity.decoration.ArmorStand;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.TooltipFlag;
import net.minecraft.world.item.UseAnim;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.Vec3;

import javax.annotation.Nullable;
import java.util.List;

/**
 * Bua Trong Luc: giu chuot phai de tu luc, tha ra de dap xuong dat.
 * Neu dang o tren khong, nguoi choi lao xuong va dap khi cham dat (cang cao cang dau).
 */
public class GravityHammerItem extends Item implements MysticWeapon {
    public static final int FULL_CHARGE = 20;
    public static final int MAX_HOVER = 40;
    public static final int COOLDOWN = 35;
    public static final String SLAM_TAG = "mysticarsenal_slam";

    private final Multimap<Attribute, AttributeModifier> modifiers;

    public GravityHammerItem(Properties props) {
        super(props);
        this.modifiers = ImmutableMultimap.<Attribute, AttributeModifier>builder()
                .put(Attributes.ATTACK_DAMAGE, new AttributeModifier(BASE_ATTACK_DAMAGE_UUID, "Hammer damage", 13.0, AttributeModifier.Operation.ADDITION))
                .put(Attributes.ATTACK_SPEED, new AttributeModifier(BASE_ATTACK_SPEED_UUID, "Hammer speed", -3.2, AttributeModifier.Operation.ADDITION))
                .build();
    }

    @Override
    @SuppressWarnings("deprecation")
    public Multimap<Attribute, AttributeModifier> getDefaultAttributeModifiers(EquipmentSlot slot) {
        return slot == EquipmentSlot.MAINHAND ? this.modifiers : super.getDefaultAttributeModifiers(slot);
    }

    @Override
    public boolean hurtEnemy(ItemStack stack, LivingEntity target, LivingEntity attacker) {
        stack.hurtAndBreak(1, attacker, e -> e.broadcastBreakEvent(EquipmentSlot.MAINHAND));
        return true;
    }

    @Override
    public int getEnchantmentValue() {
        return 15;
    }

    @Override
    public boolean isValidRepairItem(ItemStack stack, ItemStack repair) {
        return repair.is(net.minecraft.world.item.Items.IRON_BLOCK);
    }

    @Override
    public UseAnim getUseAnimation(ItemStack stack) {
        return UseAnim.SPEAR;
    }

    @Override
    public int getUseDuration(ItemStack stack) {
        return 72000;
    }

    @Override
    public InteractionResultHolder<ItemStack> use(Level level, Player player, InteractionHand hand) {
        player.startUsingItem(hand);
        if (level.isClientSide) {
            player.playSound(SoundEvents.BEACON_ACTIVATE, 0.5F, 1.6F);
        }
        return InteractionResultHolder.consume(player.getItemInHand(hand));
    }

    @Override
    public void onUseTick(Level level, LivingEntity user, ItemStack stack, int remaining) {
        int used = getUseDuration(stack) - remaining;
        // Tu luc tren khong: lo lung cham lai (toi da 2 giay)
        if (!user.onGround() && used < MAX_HOVER) {
            Vec3 m = user.getDeltaMovement();
            if (m.y < -0.06) {
                user.setDeltaMovement(m.x * 0.9, -0.06, m.z * 0.9);
            }
            user.resetFallDistance();
        }
        if (level.isClientSide) {
            float charge = Math.min(1F, used / (float) FULL_CHARGE);
            int n = 1 + (int) (charge * 3);
            for (int i = 0; i < n; i++) {
                double a = level.random.nextDouble() * Math.PI * 2;
                double r = 1.6 - charge * 0.8;
                level.addParticle(ParticleTypes.REVERSE_PORTAL,
                        user.getX() + Math.cos(a) * r, user.getY() + 0.1 + level.random.nextDouble() * 2, user.getZ() + Math.sin(a) * r,
                        -Math.cos(a) * 0.05, 0.02, -Math.sin(a) * 0.05);
            }
            if (used == FULL_CHARGE) {
                user.playSound(SoundEvents.RESPAWN_ANCHOR_CHARGE, 0.8F, 0.8F);
            }
        }
    }

    @Override
    public void releaseUsing(ItemStack stack, Level level, LivingEntity user, int remaining) {
        if (!(user instanceof Player player)) return;
        int used = getUseDuration(stack) - remaining;
        if (used < (user.onGround() ? 8 : 4)) return;
        float charge = Math.min(1F, used / (float) FULL_CHARGE);
        player.getCooldowns().addCooldown(this, Awakening.cd(stack, COOLDOWN));
        if (level.isClientSide) return;

        stack.hurtAndBreak(2, player, p -> p.broadcastBreakEvent(player.getUsedItemHand()));

        if (player.onGround()) {
            slam((ServerLevel) level, player, charge, 0F);
        } else {
            // Lao xuong: luu trang thai, dap khi cham dat (xem HammerEvents)
            CompoundTag tag = new CompoundTag();
            tag.putFloat("charge", charge);
            tag.putLong("time", level.getGameTime());
            tag.putDouble("startY", player.getY());
            player.getPersistentData().put(SLAM_TAG, tag);
            Vec3 m = player.getDeltaMovement();
            player.setDeltaMovement(m.x * 0.4, -2.2, m.z * 0.4);
            player.hurtMarked = true;
            level.playSound(null, player.getX(), player.getY(), player.getZ(), SoundEvents.TRIDENT_RIPTIDE_3, SoundSource.PLAYERS, 1.0F, 0.6F);
        }
    }

    /**
     * Dap bua: hat tung moi sinh vat xung quanh, gay sat thuong va tao song xung kich.
     *
     * @param fallBonus do cao da roi (block)
     */
    public static void slam(ServerLevel level, Player player, float charge, float fallBonus) {
        float radius = 4.0F + charge * 3.0F + Math.min(fallBonus, 25F) * 0.15F;
        float damage = 8.0F + charge * 14.0F + Math.min(fallBonus, 40F) * 1.2F;
        Vec3 center = player.position();

        List<LivingEntity> victims = level.getEntitiesOfClass(LivingEntity.class,
                player.getBoundingBox().inflate(radius, 2.5, radius),
                e -> e != player && e.isAlive() && !(e instanceof ArmorStand)
                        && !(e instanceof TamableAnimal t && t.isOwnedBy(player))
                        && !player.isAlliedTo(e)
                        && e.distanceToSqr(center) <= radius * radius);

        for (LivingEntity e : victims) {
            double dist = Math.sqrt(e.distanceToSqr(center));
            float falloff = (float) (1.0 - dist / (radius + 1.0) * 0.5);
            e.hurt(player.damageSources().playerAttack(player), damage * falloff);
            Vec3 away = new Vec3(e.getX() - center.x, 0, e.getZ() - center.z);
            away = away.lengthSqr() < 1.0E-4 ? Vec3.ZERO : away.normalize();
            e.setDeltaMovement(away.x * 0.5, 0.75 + charge * 0.45, away.z * 0.5);
            e.hurtMarked = true;
            e.hasImpulse = true;
        }

        // --- Hieu ung ---
        level.playSound(null, center.x, center.y, center.z, SoundEvents.GENERIC_EXPLODE, SoundSource.PLAYERS, 1.2F, 0.55F);
        level.playSound(null, center.x, center.y, center.z, SoundEvents.ANVIL_LAND, SoundSource.PLAYERS, 0.8F, 0.5F);
        level.playSound(null, center.x, center.y, center.z, SoundEvents.WARDEN_SONIC_BOOM, SoundSource.PLAYERS, 0.35F, 1.4F);

        BlockPos below = BlockPos.containing(center.x, center.y - 0.2, center.z);
        BlockState ground = level.getBlockState(below);
        if (ground.isAir()) ground = Blocks.STONE.defaultBlockState();
        BlockParticleOption dust = new BlockParticleOption(ParticleTypes.BLOCK, ground);

        level.sendParticles(ParticleTypes.EXPLOSION, center.x, center.y + 0.4, center.z, 3, 0.6, 0.1, 0.6, 0);
        level.sendParticles(ParticleTypes.SONIC_BOOM, center.x, center.y + 0.3, center.z, 1, 0, 0, 0, 0);
        for (float r = 1.0F; r <= radius; r += 0.75F) {
            int points = Mth.ceil(r * 7);
            for (int i = 0; i < points; i++) {
                double a = (Math.PI * 2 * i) / points;
                double x = center.x + Math.cos(a) * r;
                double z = center.z + Math.sin(a) * r;
                level.sendParticles(dust, x, center.y + 0.1, z, 3, 0.1, 0.05, 0.1, 0.15);
                if (i % 2 == 0) {
                    level.sendParticles(ParticleTypes.REVERSE_PORTAL, x, center.y + 0.2, z, 1, 0, 0.1, 0, 0.05);
                }
            }
        }
        level.sendParticles(ParticleTypes.CLOUD, center.x, center.y + 0.1, center.z, 30, radius * 0.4, 0.05, radius * 0.4, 0.08);
    }

    @Override
    public void appendHoverText(ItemStack stack, @Nullable Level level, List<Component> tooltip, TooltipFlag flag) {
        tooltip.add(Component.translatable("item.mysticarsenal.gravity_hammer.desc1").withStyle(ChatFormatting.AQUA));
        tooltip.add(Component.translatable("item.mysticarsenal.gravity_hammer.desc2").withStyle(ChatFormatting.GRAY));
    }

    @Override
    public boolean isFoil(ItemStack stack) {
        return Awakening.isAwakened(stack) || super.isFoil(stack);
    }

    @Override
    public void awakenedSkill(net.minecraft.server.level.ServerPlayer player, ItemStack stack) {
        // Sup Do Trong Luc: hut moi ke dich trong 14 block ve phia ban roi tu dong dap xuong
        net.minecraft.server.level.ServerLevel level = player.serverLevel();
        for (net.minecraft.world.entity.LivingEntity e : com.mysticarsenal.awaken.Skills.enemies(player, 14)) {
            net.minecraft.world.phys.Vec3 to = player.position().subtract(e.position());
            e.setDeltaMovement(to.normalize().scale(Math.min(2.2, to.length() * 0.18)).add(0, 0.35, 0));
            e.hurtMarked = true;
        }
        level.sendParticles(net.minecraft.core.particles.ParticleTypes.REVERSE_PORTAL, player.getX(), player.getY(1.0), player.getZ(), 200, 7, 1.5, 7, 0.0);
        level.playSound(null, player.blockPosition(), net.minecraft.sounds.SoundEvents.WARDEN_SONIC_CHARGE, net.minecraft.sounds.SoundSource.PLAYERS, 1.2F, 1.2F);
        com.mysticarsenal.awaken.Skills.later(14, () -> { if (player.isAlive()) slam(player.serverLevel(), player, 1.0F, 16.0F); });
    }

    @Override
    public int awakenedCooldown() {
        return 400;
    }
}
