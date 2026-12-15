package com.mysticarsenal.net;

import com.mysticarsenal.MysticArsenal;
import com.mysticarsenal.awaken.Awakening;
import com.mysticarsenal.awaken.MysticWeapon;
import net.minecraft.ChatFormatting;
import net.minecraft.network.FriendlyByteBuf;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.item.ItemStack;
import net.minecraftforge.network.NetworkDirection;
import net.minecraftforge.network.NetworkEvent;
import net.minecraftforge.network.NetworkRegistry;
import net.minecraftforge.network.simple.SimpleChannel;

import java.util.function.Supplier;

/** Goi tin phim chieu: client bam G/R -> server dung chieu cua vu khi dang cam. */
public final class ModNetwork {
    private static final String VERSION = "1";
    @SuppressWarnings("removal")
    public static final SimpleChannel CHANNEL = NetworkRegistry.newSimpleChannel(
            new ResourceLocation(MysticArsenal.MODID, "main"), () -> VERSION, VERSION::equals, VERSION::equals);

    public static final String ALT_CD = "MysticAltCd";
    public static final String ALT_CD_TOTAL = "MysticAltCdTotal";

    public record SkillPacket(int which) {
        public static void encode(SkillPacket p, FriendlyByteBuf buf) {
            buf.writeByte(p.which);
        }

        public static SkillPacket decode(FriendlyByteBuf buf) {
            return new SkillPacket(buf.readByte());
        }

        public static void handle(SkillPacket p, Supplier<NetworkEvent.Context> ctx) {
            ServerPlayer player = ctx.get().getSender();
            if (player != null && player.isAlive() && !player.isSpectator()) useSkill(player, p.which);
        }
    }

    public static void register() {
        CHANNEL.messageBuilder(SkillPacket.class, 0, NetworkDirection.PLAY_TO_SERVER)
                .encoder(SkillPacket::encode).decoder(SkillPacket::decode)
                .consumerMainThread(SkillPacket::handle).add();
    }

    /** which = 0: chieu chinh (G), 1: chieu thuc tinh (R). */
    public static void useSkill(ServerPlayer player, int which) {
        ItemStack stack = player.getMainHandItem();
        if (!(stack.getItem() instanceof MysticWeapon weapon)) return;
        if (which == 0) {
            if (!weapon.primarySkill(player, stack) && !player.getCooldowns().isOnCooldown(stack.getItem())) {
                player.displayClientMessage(Component.translatable("msg.mysticarsenal.no_active").withStyle(ChatFormatting.GRAY), true);
            }
            return;
        }
        if (!Awakening.isAwakened(stack)) {
            player.displayClientMessage(Component.translatable("msg.mysticarsenal.need_awaken", Awakening.level(stack))
                    .withStyle(ChatFormatting.GRAY), true);
            return;
        }
        long now = player.level().getGameTime();
        long ready = stack.getOrCreateTag().getLong(ALT_CD);
        if (ready > now) {
            player.displayClientMessage(Component.translatable("msg.mysticarsenal.alt_cooldown", (ready - now + 19) / 20)
                    .withStyle(ChatFormatting.GRAY), true);
            return;
        }
        int cd = weapon.awakenedCooldown();
        stack.getOrCreateTag().putLong(ALT_CD, now + cd);
        stack.getOrCreateTag().putInt(ALT_CD_TOTAL, cd);
        player.swing(net.minecraft.world.InteractionHand.MAIN_HAND, true);
        weapon.awakenedSkill(player, stack);
    }

    private ModNetwork() {}
}
