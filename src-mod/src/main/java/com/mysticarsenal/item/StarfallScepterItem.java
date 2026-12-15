package com.mysticarsenal.item;

import com.mysticarsenal.awaken.Awakening;
import com.mysticarsenal.awaken.MysticWeapon;
import com.google.common.collect.ImmutableMultimap;
import com.google.common.collect.Multimap;
import com.mysticarsenal.entity.MeteorEntity;
import net.minecraft.ChatFormatting;
import net.minecraft.network.chat.Component;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.util.RandomSource;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResultHolder;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.entity.ai.attributes.Attribute;
import net.minecraft.world.entity.ai.attributes.AttributeModifier;
import net.minecraft.world.entity.ai.attributes.Attributes;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.TooltipFlag;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.Vec3;

import javax.annotation.Nullable;
import java.util.List;

/** Quyen Truong Sao Bang: chuot phai goi mua thien thach xuong cho dang nham. */
public class StarfallScepterItem extends Item implements MysticWeapon {
    public static final int METEORS = 12;
    public static final int COOLDOWN = 160;
    private final Multimap<Attribute, AttributeModifier> modifiers;

    public StarfallScepterItem(Properties props) {
        super(props);
        this.modifiers = ImmutableMultimap.<Attribute, AttributeModifier>builder()
                .put(Attributes.ATTACK_DAMAGE, new AttributeModifier(BASE_ATTACK_DAMAGE_UUID, "Scepter damage", 8.0, AttributeModifier.Operation.ADDITION))
                .put(Attributes.ATTACK_SPEED, new AttributeModifier(BASE_ATTACK_SPEED_UUID, "Scepter speed", -2.6, AttributeModifier.Operation.ADDITION))
                .build();
    }

    @Override
    @SuppressWarnings("deprecation")
    public Multimap<Attribute, AttributeModifier> getDefaultAttributeModifiers(EquipmentSlot slot) {
        return slot == EquipmentSlot.MAINHAND ? this.modifiers : super.getDefaultAttributeModifiers(slot);
    }

    @Override
    public InteractionResultHolder<ItemStack> use(Level level, Player player, InteractionHand hand) {
        ItemStack stack = player.getItemInHand(hand);
        if (!level.isClientSide) {
            Vec3 target = AimUtil.aimPoint(level, player, 48);
            Vec3 back = player.getLookAngle().multiply(1, 0, 1).normalize();
            RandomSource r = level.random;
            for (int i = 0; i < METEORS; i++) {
                double a = r.nextDouble() * Math.PI * 2;
                double d = Math.sqrt(r.nextDouble()) * 4.5;
                Vec3 land = target.add(Math.cos(a) * d, 0, Math.sin(a) * d);
                Vec3 start = land.add(back.scale(-10 - r.nextDouble() * 4)).add(0, 26 + i * 2.6, 0);
                MeteorEntity meteor = new MeteorEntity(level, player);
                meteor.setPos(start);
                meteor.setDeltaMovement(land.subtract(start).normalize().scale(1.5 + r.nextDouble() * 0.3));
                level.addFreshEntity(meteor);
            }
            level.playSound(null, player.getX(), player.getY(), player.getZ(), SoundEvents.BEACON_POWER_SELECT, SoundSource.PLAYERS, 1.5F, 0.6F);
            level.playSound(null, target.x, target.y, target.z, SoundEvents.ENDER_DRAGON_GROWL, SoundSource.PLAYERS, 0.6F, 1.6F);
            stack.hurtAndBreak(4, player, p -> p.broadcastBreakEvent(hand));
        }
        player.getCooldowns().addCooldown(this, Awakening.cd(stack, COOLDOWN));
        player.swing(hand);
        return InteractionResultHolder.sidedSuccess(stack, level.isClientSide);
    }

    @Override
    public void appendHoverText(ItemStack stack, @Nullable Level level, List<Component> tooltip, TooltipFlag flag) {
        tooltip.add(Component.translatable("item.mysticarsenal.starfall_scepter.desc1").withStyle(ChatFormatting.GOLD));
        tooltip.add(Component.translatable("item.mysticarsenal.starfall_scepter.desc2").withStyle(ChatFormatting.GRAY));
    }

    @Override
    public boolean isFoil(ItemStack stack) {
        return Awakening.isAwakened(stack) || super.isFoil(stack);
    }

    @Override
    public void awakenedSkill(net.minecraft.server.level.ServerPlayer player, ItemStack stack) {
        // Sao Choi: mot thien thach khong lo roi xuong cho dang nham
        net.minecraft.server.level.ServerLevel level = player.serverLevel();
        net.minecraft.world.phys.Vec3 target = AimUtil.aimPoint(level, player, 48);
        net.minecraft.world.phys.Vec3 start = target.add(player.getLookAngle().multiply(1, 0, 1).normalize().scale(-14)).add(0, 34, 0);
        com.mysticarsenal.entity.MeteorEntity m = new com.mysticarsenal.entity.MeteorEntity(level, player);
        m.setBig();
        m.setPos(start);
        m.setDeltaMovement(target.subtract(start).normalize().scale(1.3));
        level.addFreshEntity(m);
        level.playSound(null, player.blockPosition(), net.minecraft.sounds.SoundEvents.ENDER_DRAGON_GROWL, net.minecraft.sounds.SoundSource.PLAYERS, 1.2F, 0.6F);
    }

    @Override
    public int awakenedCooldown() {
        return 400;
    }
}
