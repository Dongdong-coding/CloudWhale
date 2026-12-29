#import <Cocoa/Cocoa.h>
#import <CoreImage/CoreImage.h>
int main(int argc, const char *argv[]) {
    @autoreleasepool {
        if(argc!=3) return 2;
        NSString *url=[NSString stringWithUTF8String:argv[1]];
        CIFilter *qr=[CIFilter filterWithName:@"CIQRCodeGenerator"];
        [qr setValue:[url dataUsingEncoding:NSUTF8StringEncoding] forKey:@"inputMessage"];
        [qr setValue:@"Q" forKey:@"inputCorrectionLevel"];
        CIImage *image=qr.outputImage;
        CGRect bounds=CGRectInset(image.extent,-4,-4);
        CIImage *white=[[CIImage imageWithColor:[CIColor colorWithRed:1 green:1 blue:1 alpha:1]] imageByCroppingToRect:bounds];
        image=[[image imageByCompositingOverImage:white] imageByApplyingTransform:CGAffineTransformMakeScale(9,9)];
        CIContext *context=[CIContext contextWithOptions:nil];
        CGImageRef cg=[context createCGImage:image fromRect:image.extent];
        NSData *data=[[[NSBitmapImageRep alloc] initWithCGImage:cg] representationUsingType:NSBitmapImageFileTypePNG properties:@{}];
        CGImageRelease(cg);
        NSString *file=[NSString stringWithUTF8String:argv[2]];
        if(![data writeToFile:file atomically:YES]) return 1;
        CIImage *saved=[CIImage imageWithContentsOfURL:[NSURL fileURLWithPath:file]];
        CIDetector *decoder=[CIDetector detectorOfType:CIDetectorTypeQRCode context:context options:@{CIDetectorAccuracy:CIDetectorAccuracyHigh}];
        CIQRCodeFeature *feature=(CIQRCodeFeature *)[[decoder featuresInImage:saved] firstObject];
        if(![feature.messageString isEqualToString:url])return 3;
        printf("verified %s\n",feature.messageString.UTF8String);
    }
    return 0;
}
