package com.mysticarsenal.pet;

import net.minecraft.ChatFormatting;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResultHolder;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.TooltipFlag;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.Vec3;

import javax.annotation.Nullable;
import java.util.List;
import java.util.function.Supplier;

/** Linh Thach: chuot phai de goi thu cung nguyen to. Thu cung chet thi roi lai linh thach. */
public class PetStoneItem extends Item {
    private final Supplier<? extends EntityType<? extends Mob>> type;
    private final String key;

    public PetStoneItem(Supplier<? extends EntityType<? extends Mob>> type, String key, Properties props) {
        super(props);
        this.type = type;
        this.key = key;
    }

    @Override
    public InteractionResultHolder<ItemStack> use(Level level, Player player, InteractionHand hand) {
        ItemStack stack = player.getItemInHand(hand);
        if (level instanceof ServerLevel server) {
            Mob pet = type.get().create(server);
            if (pet == null) return InteractionResultHolder.fail(stack);
            Vec3 at = player.position().add(player.getLookAngle().multiply(1, 0, 1).normalize().scale(1.5)).add(0, 0.5, 0);
            pet.moveTo(at.x, at.y, at.z, player.getYRot(), 0);
            ((ElementPet) pet).setOwnerId(player.getUUID());
            pet.setCustomName(Component.translatable("pet.mysticarsenal." + key + ".name", player.getName()));
            server.addFreshEntity(pet);
            server.playSound(null, at.x, at.y, at.z, SoundEvents.AMETHYST_BLOCK_CHIME, SoundSource.PLAYERS, 1.5F, 1.2F);
            server.sendParticles(net.minecraft.core.particles.ParticleTypes.TOTEM_OF_UNDYING, at.x, at.y + 0.5, at.z, 30, 0.4, 0.5, 0.4, 0.3);
            if (!player.getAbilities().instabuild) stack.shrink(1);
        }
        return InteractionResultHolder.sidedSuccess(stack, level.isClientSide);
    }

    @Override
    public boolean isFoil(ItemStack stack) {
        return true;
    }

    @Override
    public void appendHoverText(ItemStack stack, @Nullable Level level, List<Component> tooltip, TooltipFlag flag) {
        tooltip.add(Component.translatable("pet.mysticarsenal." + key + ".desc").withStyle(ChatFormatting.GRAY));
        tooltip.add(Component.translatable("tooltip.mysticarsenal.pet_howto").withStyle(ChatFormatting.DARK_GRAY));
    }
}
